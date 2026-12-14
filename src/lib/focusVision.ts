import { FilesetResolver, FaceLandmarker, ObjectDetector } from '@mediapipe/tasks-vision';
import { pickSweetBrowserVoice, preparePronunciationText } from './sweetVoice';

export type FocusState = 'idle' | 'focused' | 'drowsy' | 'distracted' | 'away';

export type BookFocusMode = 'book_desk' | 'screen_hybrid';

export type GazeTarget =
  | 'looking_at_book'
  | 'no_book_visible'
  | 'phone_detected'
  | 'looking_at_camera_or_up'
  | 'looking_sideways'
  | 'looking_away'
  | 'eyes_closed'
  | 'no_face'
  | 'idle';

export interface EyeLandmarkOverlay {
  leftIris: { x: number; y: number };
  rightIris: { x: number; y: number };
  leftEyeCenter: { x: number; y: number };
  rightEyeCenter: { x: number; y: number };
  leftEyeRadiusX: number;
  leftEyeRadiusY: number;
  rightEyeRadiusX: number;
  rightEyeRadiusY: number;
}

export interface DetectedObjectBox {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  width: number; // normalized 0..1
  height: number; // normalized 0..1
  score: number; // 0..1 confidence
  label: 'book' | 'cell phone' | 'laptop';
}

export interface BookGazeCalibration {
  gazeX: number;
  gazeY: number;
  yawSigned: number;
  pitchRatio: number;
  capturedAt: string;
}

export interface AnalyzeOptions {
  bookFocusMode?: BookFocusMode;
  calibration?: BookGazeCalibration | null;
  requireBookInView?: boolean;
}

export interface FrameAnalysisResult {
  engineMode: 'mediapipe' | 'motion-fallback';
  objectDetectorReady: boolean;
  facePresent: boolean;
  eyeOpennessPct: number; // 0..100
  headAligned: boolean;
  bookDetected: boolean;
  bookConfidencePct: number;
  phoneDetected: boolean;
  detectedBoxes: DetectedObjectBox[];
  lookingAtBook: boolean;
  bookFocusPct: number; // 0..100 confidence student is genuinely looking at book
  gazeTarget: GazeTarget;
  gazeX: number; // -1 .. +1 horizontal iris gaze
  gazeY: number; // -1 (looking up) .. 0 (camera level) .. +1 (looking down at book)
  yawSigned: number; // signed yaw offset (-0.5..+0.5)
  pitchRatio: number; // forehead-to-nose relative height ratio
  overlay?: EyeLandmarkOverlay;
  state: FocusState;
  stateReason: string;
}

const LOCAL_WASM_URL = '/mediapipe-wasm';
const CDN_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';
const FACE_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const OBJECT_DETECTOR_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite';

let mediaPipeLogGuardInstalled = false;

function installMediaPipeInfoLogGuard(): void {
  if (mediaPipeLogGuardInstalled || typeof console === 'undefined') return;
  mediaPipeLogGuardInstalled = true;
  const origError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const first = typeof args[0] === 'string' ? args[0] : '';
    if (
      first.startsWith('INFO: Created TensorFlow Lite') ||
      first.includes('Created TensorFlow Lite XNNPACK delegate') ||
      first.includes('Feedback manager requires a model with a single signature inference') ||
      /^I\d{4}\s/.test(first)
    ) {
      console.info(...args);
      return;
    }
    origError(...args);
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(prev: number, next: number, alpha: number): number {
  return prev + (next - prev) * alpha;
}

export class StudyFocusVisionEngine {
  private landmarker: FaceLandmarker | null = null;
  private objectDetector: ObjectDetector | null = null;
  private objectDetectorReady = false;
  private mode: 'mediapipe' | 'motion-fallback' = 'motion-fallback';
  private initInFlight: Promise<'mediapipe' | 'motion-fallback'> | null = null;
  private prevFrameData: Uint8ClampedArray | null = null;
  private offscreenCanvas: HTMLCanvasElement | null = null;
  private stillCounter = 0;

  // Temporal EMA smoothing state for rock-steady iris + book gaze tracking
  private smoothedInitialized = false;
  private smoothGazeX = 0;
  private smoothGazeY = 0;
  private smoothYaw = 0;
  private smoothPitch = 0.56;
  private smoothEyeOpen = 85;
  private smoothOverlay: EyeLandmarkOverlay | null = null;
  private missingFaceTicks = 0;
  private consecutiveFaceErrors = 0;
  private lastFaceTsMs = 0;
  private lastObjTsMs = 0;

  // Object detector cache (run ~every 260ms on CPU so it never clashes with FaceLandmarker GPU)
  private lastObjectDetectMs = 0;
  private cachedBoxes: DetectedObjectBox[] = [];
  private lastBookSeenMs = 0;
  private lastBookConfidencePct = 0;
  private lastPhoneSeenMs = 0;

  async init(): Promise<'mediapipe' | 'motion-fallback'> {
    if (this.mode === 'mediapipe' && this.landmarker && this.objectDetectorReady) {
      return 'mediapipe';
    }
    if (this.initInFlight) {
      return this.initInFlight;
    }
    this.initInFlight = this.doInit().finally(() => {
      this.initInFlight = null;
    });
    return this.initInFlight;
  }

  private async doInit(): Promise<'mediapipe' | 'motion-fallback'> {
    installMediaPipeInfoLogGuard();

    try {
      let vision: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>> | null = null;
      try {
        vision = await FilesetResolver.forVisionTasks(LOCAL_WASM_URL);
      } catch {
        try {
          vision = await FilesetResolver.forVisionTasks(CDN_WASM_URL);
        } catch {
          this.mode = 'motion-fallback';
          return this.mode;
        }
      }

      let canTryGpu = false;
      try {
        const probeCanvas = document.createElement('canvas');
        canTryGpu = Boolean(probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl'));
      } catch {
        canTryGpu = false;
      }

      // 1. Load FaceLandmarker (478-pt face + iris + 52 blendshapes) if not already ready
      if (!this.landmarker) {
        if (canTryGpu) {
          try {
            this.landmarker = await FaceLandmarker.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath: FACE_LANDMARKER_MODEL_URL,
                delegate: 'GPU',
              },
              outputFaceBlendshapes: true,
              runningMode: 'VIDEO',
              numFaces: 1,
            });
            this.mode = 'mediapipe';
          } catch {
            this.landmarker = null;
          }
        }

        if (!this.landmarker) {
          try {
            this.landmarker = await FaceLandmarker.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath: FACE_LANDMARKER_MODEL_URL,
                delegate: 'CPU',
              },
              outputFaceBlendshapes: true,
              runningMode: 'VIDEO',
              numFaces: 1,
            });
            this.mode = 'mediapipe';
          } catch {
            this.mode = 'motion-fallback';
            return 'motion-fallback';
          }
        }
      } else {
        this.mode = 'mediapipe';
      }

      // 2. Load ObjectDetector (EfficientDet-Lite0) sequentially on CPU (XNNPACK)
      // Running ObjectDetector on CPU avoids competing WebGL contexts with FaceLandmarker.
      if (!this.objectDetector || !this.objectDetectorReady) {
        try {
          this.objectDetector = await ObjectDetector.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: OBJECT_DETECTOR_MODEL_URL,
              delegate: 'CPU',
            },
            runningMode: 'VIDEO',
            maxResults: 10,
            scoreThreshold: 0.18,
            categoryAllowlist: ['book', 'cell phone', 'laptop'],
          });
          this.objectDetectorReady = true;
        } catch {
          this.objectDetector = null;
          this.objectDetectorReady = false;
        }
      }

      return this.mode;
    } catch (err) {
      console.warn('[Vision Engine] WebAssembly instantiation caught LinkError/import error, falling back to motion-fallback mode:', err);
      this.landmarker = null;
      this.objectDetector = null;
      this.objectDetectorReady = false;
      this.mode = 'motion-fallback';
      return 'motion-fallback';
    }
  }

  private refreshObjectDetections(
    video: HTMLVideoElement,
    timestampMs: number,
    isActivelyLookingDown: boolean
  ): {
    bookDetected: boolean;
    bookConfidencePct: number;
    phoneDetected: boolean;
    boxes: DetectedObjectBox[];
  } {
    if (!this.objectDetector || !this.objectDetectorReady) {
      return {
        bookDetected: false,
        bookConfidencePct: 0,
        phoneDetected: false,
        boxes: [],
      };
    }

    if (timestampMs - this.lastObjectDetectMs >= 250) {
      this.lastObjectDetectMs = timestampMs;
      const objTs = Math.max(this.lastObjTsMs + 1, Math.floor(timestampMs));
      this.lastObjTsMs = objTs;
      try {
        const res = this.objectDetector.detectForVideo(video, objTs);
        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 480;
        const nextBoxes: DetectedObjectBox[] = [];
        let bestBookScore = 0;
        let sawPhone = false;

        for (const det of res.detections || []) {
          const cat = det.categories?.[0];
          if (!cat || !det.boundingBox) continue;
          const label = cat.categoryName;
          const score = cat.score || 0;
          if (label === 'book' && score >= 0.18) {
            bestBookScore = Math.max(bestBookScore, score);
            nextBoxes.push({
              x: clamp(det.boundingBox.originX / vw, 0, 1),
              y: clamp(det.boundingBox.originY / vh, 0, 1),
              width: clamp(det.boundingBox.width / vw, 0, 1),
              height: clamp(det.boundingBox.height / vh, 0, 1),
              score,
              label: 'book',
            });
          } else if (label === 'cell phone' && score >= 0.40) {
            sawPhone = true;
            nextBoxes.push({
              x: clamp(det.boundingBox.originX / vw, 0, 1),
              y: clamp(det.boundingBox.originY / vh, 0, 1),
              width: clamp(det.boundingBox.width / vw, 0, 1),
              height: clamp(det.boundingBox.height / vh, 0, 1),
              score,
              label: 'cell phone',
            });
          } else if (label === 'laptop' && score >= 0.45) {
            nextBoxes.push({
              x: clamp(det.boundingBox.originX / vw, 0, 1),
              y: clamp(det.boundingBox.originY / vh, 0, 1),
              width: clamp(det.boundingBox.width / vw, 0, 1),
              height: clamp(det.boundingBox.height / vh, 0, 1),
              score,
              label: 'laptop',
            });
          }
        }

        this.cachedBoxes = nextBoxes;
        if (bestBookScore >= 0.18) {
          this.lastBookSeenMs = timestampMs;
          this.lastBookConfidencePct = Math.round(bestBookScore * 100);
        }
        if (sawPhone) {
          this.lastPhoneSeenMs = timestampMs;
        }
      } catch {
        // Ignore transient object detection error on single frame
      }
    }

    // Post-detection grace window ONLY AFTER a real book has already been seen
    // (0ms if no book was ever seen; longer continuity while actively looking down to cover page turns)
    const graceMs = isActivelyLookingDown ? 4600 : 2800;
    const bookRecentlySeen =
      this.lastBookSeenMs > 0 && timestampMs - this.lastBookSeenMs <= graceMs;
    const phoneRecentlySeen =
      this.lastPhoneSeenMs > 0 && timestampMs - this.lastPhoneSeenMs <= 1600;

    return {
      bookDetected: bookRecentlySeen,
      bookConfidencePct: bookRecentlySeen ? this.lastBookConfidencePct : 0,
      phoneDetected: phoneRecentlySeen,
      boxes: this.cachedBoxes,
    };
  }

  analyzeVideoFrame(
    video: HTMLVideoElement,
    timestampMs: number,
    options: AnalyzeOptions = {}
  ): FrameAnalysisResult {
    const bookFocusMode: BookFocusMode = options.bookFocusMode || 'book_desk';
    const calibration = options.calibration ?? null;
    const requireBookInView = options.requireBookInView ?? true;

    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return {
        engineMode: this.mode,
        objectDetectorReady: this.objectDetectorReady,
        facePresent: false,
        eyeOpennessPct: 0,
        headAligned: false,
        bookDetected: false,
        bookConfidencePct: 0,
        phoneDetected: false,
        detectedBoxes: [],
        lookingAtBook: false,
        bookFocusPct: 0,
        gazeTarget: 'idle',
        gazeX: 0,
        gazeY: 0,
        yawSigned: 0,
        pitchRatio: 0.56,
        state: 'idle',
        stateReason: 'Waiting for camera stream...',
      };
    }

    if (this.mode === 'mediapipe' && this.landmarker) {
      try {
        const faceTs = Math.max(this.lastFaceTsMs + 1, Math.floor(timestampMs));
        this.lastFaceTsMs = faceTs;
        const res = this.landmarker.detectForVideo(video, faceTs);
        this.consecutiveFaceErrors = 0;

        const isLookingDownNow = this.smoothedInitialized && (this.smoothGazeY >= 0.22 || this.smoothPitch >= 0.58);
        const objInfo = this.refreshObjectDetections(video, timestampMs, isLookingDownNow);

        if (!res.faceLandmarks || res.faceLandmarks.length === 0) {
          this.missingFaceTicks++;
          if (this.missingFaceTicks > 2) {
            this.smoothedInitialized = false;
            this.smoothOverlay = null;
          }
          return {
            engineMode: 'mediapipe',
            objectDetectorReady: this.objectDetectorReady,
            facePresent: false,
            eyeOpennessPct: 0,
            headAligned: false,
            bookDetected: objInfo.bookDetected,
            bookConfidencePct: objInfo.bookConfidencePct,
            phoneDetected: objInfo.phoneDetected,
            detectedBoxes: objInfo.boxes,
            lookingAtBook: false,
            bookFocusPct: 0,
            gazeTarget: 'no_face',
            gazeX: 0,
            gazeY: 0,
            yawSigned: 0,
            pitchRatio: 0.56,
            state: 'away',
            stateReason: 'No face detected — student away from study desk',
          };
        }

        this.missingFaceTicks = 0;
        const lm = res.faceLandmarks[0];
        const hasIris = lm.length >= 478;

        // 1. Extract all ARKit eye & blink blendshapes
        let blinkLeft = 0;
        let blinkRight = 0;
        let lookDownL = 0;
        let lookDownR = 0;
        let lookUpL = 0;
        let lookUpR = 0;
        let lookOutL = 0;
        let lookOutR = 0;
        let lookInL = 0;
        let lookInR = 0;

        if (res.faceBlendshapes && res.faceBlendshapes.length > 0) {
          for (const c of res.faceBlendshapes[0].categories) {
            switch (c.categoryName) {
              case 'eyeBlinkLeft':
                blinkLeft = c.score;
                break;
              case 'eyeBlinkRight':
                blinkRight = c.score;
                break;
              case 'eyeLookDownLeft':
                lookDownL = c.score;
                break;
              case 'eyeLookDownRight':
                lookDownR = c.score;
                break;
              case 'eyeLookUpLeft':
                lookUpL = c.score;
                break;
              case 'eyeLookUpRight':
                lookUpR = c.score;
                break;
              case 'eyeLookOutLeft':
                lookOutL = c.score;
                break;
              case 'eyeLookOutRight':
                lookOutR = c.score;
                break;
              case 'eyeLookInLeft':
                lookInL = c.score;
                break;
              case 'eyeLookInRight':
                lookInR = c.score;
                break;
            }
          }
        }

        // 2. Dual-chord Eye Aspect Ratio (EAR) for accurate open/closed eye detection
        const lInner = lm[133];
        const lOuter = lm[33];
        const lW = Math.hypot(lInner.x - lOuter.x, lInner.y - lOuter.y) || 0.01;
        const lV1 = Math.hypot(lm[160].x - lm[144].x, lm[160].y - lm[144].y);
        const lV2 = Math.hypot(lm[158].x - lm[153].x, lm[158].y - lm[153].y);
        const lVc = Math.hypot(lm[159].x - lm[145].x, lm[159].y - lm[145].y);
        const earL = (lV1 + lV2 + lVc) / (3 * lW);

        const rInner = lm[362];
        const rOuter = lm[263];
        const rW = Math.hypot(rOuter.x - rInner.x, rOuter.y - rInner.y) || 0.01;
        const rV1 = Math.hypot(lm[385].x - lm[380].x, lm[385].y - lm[380].y);
        const rV2 = Math.hypot(lm[387].x - lm[373].x, lm[387].y - lm[373].y);
        const rVc = Math.hypot(lm[386].x - lm[374].x, lm[386].y - lm[374].y);
        const earR = (rV1 + rV2 + rVc) / (3 * rW);

        const ear = (earL + earR) / 2;
        const avgBlink = (blinkLeft + blinkRight) / 2;
        const lookDownAvg = (lookDownL + lookDownR) / 2;
        const lookUpAvg = (lookUpL + lookUpR) / 2;

        // Downward-gaze eyelid compensation
        const downwardCompensation = clamp(lookDownAvg * 0.24, 0, 0.20);
        const adjustedBlink = clamp(avgBlink - downwardCompensation, 0, 1);

        const earOpenPct = clamp(((ear - 0.115) / 0.175) * 100, 0, 100);
        const blendOpenPct = clamp((1 - adjustedBlink) * 100, 0, 100);
        const rawEyeOpennessPct = blendOpenPct * 0.58 + earOpenPct * 0.42;

        // 3. Head orientation (Yaw & Pitch in normalized + 3D space)
        const nose = lm[1];
        const leftEdge = lm[234];
        const rightEdge = lm[454];
        const faceWidth = Math.abs(rightEdge.x - leftEdge.x) || 0.01;
        const yawSignedRaw = clamp((nose.x - leftEdge.x) / faceWidth - 0.5, -0.5, 0.5);

        const forehead = lm[10];
        const chin = lm[152];
        const faceHeight = Math.abs(chin.y - forehead.y) || 0.01;
        const pitchByY = (nose.y - forehead.y) / faceHeight;
        const pitchDepthBoost = clamp(((chin.z - forehead.z) / faceHeight) * 0.35, -0.1, 0.16);
        const pitchRatioRaw = clamp(pitchByY + pitchDepthBoost * 0.4, 0.25, 0.95);

        // 4. Precision 2D Iris Gaze Vector (-1..+1 horizontal, -1 up .. +1 down toward book)
        const leftEyeCenter = {
          x: (lOuter.x + lInner.x) / 2,
          y: (lOuter.y + lInner.y) / 2,
        };
        const rightEyeCenter = {
          x: (rInner.x + rOuter.x) / 2,
          y: (rInner.y + rOuter.y) / 2,
        };

        const leftIrisPt = hasIris ? lm[468] : leftEyeCenter;
        const rightIrisPt = hasIris ? lm[473] : rightEyeCenter;

        const leftIrisHorizRatio = (leftIrisPt.x - leftEyeCenter.x) / (lW * 0.28);
        const rightIrisHorizRatio = (rightIrisPt.x - rightEyeCenter.x) / (rW * 0.28);
        const irisHorizRaw = clamp((leftIrisHorizRatio + rightIrisHorizRatio) / 2, -1, 1);

        // Correct ARKit horizontal sign: +x moves toward subject's Left eye outer (lookOutL) & Right eye inner (lookInR)
        const blendHoriz = ((lookOutL + lookInR) - (lookInL + lookOutR)) * 0.55;
        const rawGazeX = clamp(irisHorizRaw * 0.65 + blendHoriz * 0.35, -1, 1);

        const leftIrisVert = (leftIrisPt.y - leftEyeCenter.y) / (lW * 0.14);
        const rightIrisVert = (rightIrisPt.y - rightEyeCenter.y) / (rW * 0.14);
        const irisVertRaw = clamp((leftIrisVert + rightIrisVert) / 2, -1, 1);
        const blendVert = lookDownAvg - lookUpAvg;
        const headPitchVert = clamp((pitchRatioRaw - 0.54) / 0.14, -1, 1);

        const rawGazeY = clamp(
          irisVertRaw * 0.36 + blendVert * 0.42 + headPitchVert * 0.22,
          -1,
          1
        );

        const rawOverlay: EyeLandmarkOverlay = {
          leftIris: { x: leftIrisPt.x, y: leftIrisPt.y },
          rightIris: { x: rightIrisPt.x, y: rightIrisPt.y },
          leftEyeCenter,
          rightEyeCenter,
          leftEyeRadiusX: lW * 0.52,
          leftEyeRadiusY: Math.max(lW * 0.22, Math.abs(lm[159].y - lm[145].y) * 0.68),
          rightEyeRadiusX: rW * 0.52,
          rightEyeRadiusY: Math.max(rW * 0.22, Math.abs(lm[386].y - lm[374].y) * 0.68),
        };

        // Smooth all tracking signals smoothly (EMA)
        const alpha = 0.48;
        if (!this.smoothedInitialized) {
          this.smoothedInitialized = true;
          this.smoothGazeX = rawGazeX;
          this.smoothGazeY = rawGazeY;
          this.smoothYaw = yawSignedRaw;
          this.smoothPitch = pitchRatioRaw;
          this.smoothEyeOpen = rawEyeOpennessPct;
          this.smoothOverlay = rawOverlay;
        } else {
          this.smoothGazeX = lerp(this.smoothGazeX, rawGazeX, alpha);
          this.smoothGazeY = lerp(this.smoothGazeY, rawGazeY, alpha);
          this.smoothYaw = lerp(this.smoothYaw, yawSignedRaw, alpha);
          this.smoothPitch = lerp(this.smoothPitch, pitchRatioRaw, alpha);
          const eyeAlpha = rawEyeOpennessPct < this.smoothEyeOpen ? 0.36 : 0.55;
          this.smoothEyeOpen = lerp(this.smoothEyeOpen, rawEyeOpennessPct, eyeAlpha);
          if (this.smoothOverlay) {
            const oa = 0.62;
            this.smoothOverlay = {
              leftIris: {
                x: lerp(this.smoothOverlay.leftIris.x, rawOverlay.leftIris.x, oa),
                y: lerp(this.smoothOverlay.leftIris.y, rawOverlay.leftIris.y, oa),
              },
              rightIris: {
                x: lerp(this.smoothOverlay.rightIris.x, rawOverlay.rightIris.x, oa),
                y: lerp(this.smoothOverlay.rightIris.y, rawOverlay.rightIris.y, oa),
              },
              leftEyeCenter: {
                x: lerp(this.smoothOverlay.leftEyeCenter.x, rawOverlay.leftEyeCenter.x, oa),
                y: lerp(this.smoothOverlay.leftEyeCenter.y, rawOverlay.leftEyeCenter.y, oa),
              },
              rightEyeCenter: {
                x: lerp(this.smoothOverlay.rightEyeCenter.x, rawOverlay.rightEyeCenter.x, oa),
                y: lerp(this.smoothOverlay.rightEyeCenter.y, rawOverlay.rightEyeCenter.y, oa),
              },
              leftEyeRadiusX: lerp(this.smoothOverlay.leftEyeRadiusX, rawOverlay.leftEyeRadiusX, oa),
              leftEyeRadiusY: lerp(this.smoothOverlay.leftEyeRadiusY, rawOverlay.leftEyeRadiusY, oa),
              rightEyeRadiusX: lerp(this.smoothOverlay.rightEyeRadiusX, rawOverlay.rightEyeRadiusX, oa),
              rightEyeRadiusY: lerp(this.smoothOverlay.rightEyeRadiusY, rawOverlay.rightEyeRadiusY, oa),
            };
          }
        }

        const eyeOpennessPct = Math.round(this.smoothEyeOpen);
        const yawAbs = Math.abs(this.smoothYaw);

        const baseMeta = {
          engineMode: 'mediapipe' as const,
          objectDetectorReady: this.objectDetectorReady,
          facePresent: true,
          eyeOpennessPct,
          bookDetected: objInfo.bookDetected,
          bookConfidencePct: objInfo.bookConfidencePct,
          phoneDetected: objInfo.phoneDetected,
          detectedBoxes: objInfo.boxes,
          gazeX: Number(this.smoothGazeX.toFixed(2)),
          gazeY: Number(this.smoothGazeY.toFixed(2)),
          yawSigned: Number(this.smoothYaw.toFixed(2)),
          pitchRatio: Number(this.smoothPitch.toFixed(2)),
          overlay: this.smoothOverlay ?? rawOverlay,
        };

        // 5. Sleepy / Eyes Closed Check
        const severeHeadSlump = this.smoothPitch > 0.81;
        const eyesTrulyClosed = eyeOpennessPct < 30 && ear < 0.145;

        if (eyesTrulyClosed || severeHeadSlump) {
          return {
            ...baseMeta,
            headAligned: !severeHeadSlump,
            lookingAtBook: false,
            bookFocusPct: 0,
            gazeTarget: 'eyes_closed',
            state: 'drowsy',
            stateReason: severeHeadSlump
              ? 'Head slumped forward — possible sleepiness'
              : `Eyes closed (${eyeOpennessPct}% open) — open eyes & look at book`,
          };
        }

        // 6. Phone Distraction Check
        if (objInfo.phoneDetected) {
          return {
            ...baseMeta,
            headAligned: false,
            lookingAtBook: false,
            bookFocusPct: 0,
            gazeTarget: 'phone_detected',
            state: 'distracted',
            stateReason: 'Cell phone spotted in desk camera — put phone away and read your book',
          };
        }

        // 7. Physical Book Presence Check (when Physical Book on Desk & Require Book Visible is ON)
        if (bookFocusMode === 'book_desk' && requireBookInView && !objInfo.bookDetected) {
          return {
            ...baseMeta,
            headAligned: false,
            lookingAtBook: false,
            bookFocusPct: 0,
            gazeTarget: 'no_book_visible',
            state: 'distracted',
            stateReason: this.objectDetectorReady
              ? 'No book visible in camera — place or hold your open book in view to mark Reading Book'
              : 'Loading book recognition AI — hold open book in view or toggle Require Book Visible OFF if book is below desk frame',
          };
        }

        // 8. Calibrated Book-Spot Evaluation
        if (calibration) {
          const dyaw = Math.abs(this.smoothYaw - calibration.yawSigned);
          const dgazeX = Math.abs(this.smoothGazeX - calibration.gazeX);
          const dgazeY = Math.abs(this.smoothGazeY - calibration.gazeY);
          const dpitch = Math.abs(this.smoothPitch - calibration.pitchRatio);

          const horizError = dyaw * 2.1 + dgazeX * 0.55;
          const vertError = dgazeY * 0.72 + dpitch * 1.9;
          const totalErr = Math.hypot(horizError, vertError);
          const bookFocusPct = Math.round(clamp(100 - totalErr * 125, 0, 100));

          if (dyaw > 0.18 || dgazeX > 0.48) {
            return {
              ...baseMeta,
              headAligned: false,
              lookingAtBook: false,
              bookFocusPct,
              gazeTarget: 'looking_sideways',
              state: 'distracted',
              stateReason: 'Eyes turned sideways away from calibrated book spot',
            };
          }

          if (
            this.smoothGazeY < calibration.gazeY - 0.24 &&
            this.smoothPitch < calibration.pitchRatio - 0.08
          ) {
            return {
              ...baseMeta,
              headAligned: false,
              lookingAtBook: false,
              bookFocusPct,
              gazeTarget: 'looking_at_camera_or_up',
              state: 'distracted',
              stateReason: 'Looking up at camera/screen instead of calibrated book spot',
            };
          }

          if (bookFocusPct < 42) {
            return {
              ...baseMeta,
              headAligned: false,
              lookingAtBook: false,
              bookFocusPct,
              gazeTarget: 'looking_away',
              state: 'distracted',
              stateReason: `Gaze drifted outside calibrated book zone (${bookFocusPct}% match)`,
            };
          }

          return {
            ...baseMeta,
            headAligned: true,
            lookingAtBook: true,
            bookFocusPct: Math.max(70, bookFocusPct),
            gazeTarget: 'looking_at_book',
            state: 'focused',
            stateReason: objInfo.bookDetected
              ? `Book detected (${objInfo.bookConfidencePct}%) & eyes locked onto calibrated spot`
              : `Reading calibrated book zone (${Math.max(70, bookFocusPct)}% lock)`,
          };
        }

        // 9. Uncalibrated Mode:
        const lookingSideways =
          yawAbs > 0.20 || Math.abs(this.smoothGazeX) > 0.48 || Math.max(lookOutL, lookOutR) > 0.58;

        if (lookingSideways) {
          return {
            ...baseMeta,
            headAligned: false,
            lookingAtBook: false,
            bookFocusPct: Math.round(clamp((1 - Math.abs(this.smoothGazeX)) * 45, 5, 45)),
            gazeTarget: 'looking_sideways',
            state: 'distracted',
            stateReason: 'Eyes or head turned sideways away from book',
          };
        }

        if (bookFocusMode === 'book_desk') {
          const isLookingHighUp = this.smoothGazeY < -0.16 || lookUpAvg > 0.24 || this.smoothPitch < 0.46;

          // When physical book IS visible in frame, student can hold it at chest/reading height without staring straight down at floor
          if (objInfo.bookDetected) {
            if (isLookingHighUp) {
              return {
                ...baseMeta,
                headAligned: false,
                lookingAtBook: false,
                bookFocusPct: 32,
                gazeTarget: 'looking_at_camera_or_up',
                state: 'distracted',
                stateReason: 'Book is visible, but your eyes drifted upward away from the pages',
              };
            }
            const bookReadingPct = Math.round(
              clamp(
                (1 - yawAbs * 2.8) * (1 - Math.abs(this.smoothGazeX) * 0.75) * 92 +
                  clamp((this.smoothGazeY + 0.1) * 14, 0, 8),
                62,
                99
              )
            );
            return {
              ...baseMeta,
              headAligned: true,
              lookingAtBook: true,
              bookFocusPct: bookReadingPct,
              gazeTarget: 'looking_at_book',
              state: 'focused',
              stateReason: `Book verified (${objInfo.bookConfidencePct}%) & eyes reading steadily`,
            };
          }

          // When Require Book Visible is OFF (book flat on desk below webcam frame), enforce strict downward desk gaze
          const downwardScore = clamp(
            ((this.smoothGazeY - 0.10) / 0.34) * 55 +
              (lookDownAvg / 0.42) * 30 +
              ((this.smoothPitch - 0.57) / 0.14) * 25,
            0,
            100
          );

          const centeredBoost = clamp((1 - yawAbs * 3.5) * (1 - Math.abs(this.smoothGazeX) * 0.9), 0, 1);
          const bookFocusPct = Math.round(clamp(downwardScore * (0.65 + 0.35 * centeredBoost), 0, 100));

          const lookingDownAtDeskBook =
            (this.smoothGazeY >= 0.25 && this.smoothPitch >= 0.58) ||
            lookDownAvg >= 0.32 ||
            this.smoothPitch >= 0.62;

          if (!lookingDownAtDeskBook) {
            return {
              ...baseMeta,
              headAligned: false,
              lookingAtBook: false,
              bookFocusPct,
              gazeTarget: 'looking_at_camera_or_up',
              state: 'distracted',
              stateReason: isLookingHighUp
                ? 'Eyes looking upward away from desk — look down at your book'
                : 'Looking at camera/screen instead of down at your desk book',
            };
          }

          return {
            ...baseMeta,
            headAligned: true,
            lookingAtBook: true,
            bookFocusPct: Math.max(70, bookFocusPct),
            gazeTarget: 'looking_at_book',
            state: 'focused',
            stateReason: `Looking down into desk book zone (${Math.max(70, bookFocusPct)}% gaze lock)`,
          };
        }

        // 'screen_hybrid' mode (reading textbook/PDF on screen OR notes on desk)
        const lookingAboveScreen = this.smoothGazeY < -0.20 || lookUpAvg > 0.32 || this.smoothPitch < 0.45;
        const hybridBookPct = Math.round(
          clamp((1 - yawAbs * 3) * (1 - Math.abs(this.smoothGazeX) * 0.85) * 100, 15, 100)
        );
        if (lookingAboveScreen) {
          return {
            ...baseMeta,
            headAligned: false,
            lookingAtBook: false,
            bookFocusPct: Math.min(40, hybridBookPct),
            gazeTarget: 'looking_at_camera_or_up',
            state: 'distracted',
            stateReason: 'Eyes looking upward away from study screen / book',
          };
        }

        return {
          ...baseMeta,
          headAligned: true,
          lookingAtBook: true,
          bookFocusPct: hybridBookPct,
          gazeTarget: 'looking_at_book',
          state: 'focused',
          stateReason: objInfo.bookDetected
            ? `Book & study screen focus active (${hybridBookPct}% gaze lock)`
            : `Focused on screen / hybrid study notes (${hybridBookPct}% gaze stability)`,
        };
      } catch {
        this.consecutiveFaceErrors += 1;
        if (this.consecutiveFaceErrors >= 12) {
          this.mode = 'motion-fallback';
        } else {
          return {
            engineMode: this.mode,
            objectDetectorReady: this.objectDetectorReady,
            facePresent: this.smoothedInitialized,
            eyeOpennessPct: Math.round(this.smoothEyeOpen),
            headAligned: false,
            bookDetected: false,
            bookConfidencePct: 0,
            phoneDetected: false,
            detectedBoxes: this.cachedBoxes,
            lookingAtBook: false,
            bookFocusPct: 0,
            gazeTarget: 'idle',
            gazeX: Number(this.smoothGazeX.toFixed(2)),
            gazeY: Number(this.smoothGazeY.toFixed(2)),
            yawSigned: Number(this.smoothYaw.toFixed(2)),
            pitchRatio: Number(this.smoothPitch.toFixed(2)),
            overlay: this.smoothOverlay ?? undefined,
            state: 'idle',
            stateReason: 'Stabilizing camera eye-tracking frame...',
          };
        }
      }
    }

    // Fallback when MediaPipe models could not initialize (never falsely claim Reading Book!)
    return this.analyzeMotionFallback(video);
  }

  private analyzeMotionFallback(video: HTMLVideoElement): FrameAnalysisResult {
    if (!this.offscreenCanvas) {
      this.offscreenCanvas = document.createElement('canvas');
      this.offscreenCanvas.width = 64;
      this.offscreenCanvas.height = 48;
    }
    const ctx = this.offscreenCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return {
        engineMode: 'motion-fallback',
        objectDetectorReady: false,
        facePresent: true,
        eyeOpennessPct: 80,
        headAligned: false,
        bookDetected: false,
        bookConfidencePct: 0,
        phoneDetected: false,
        detectedBoxes: [],
        lookingAtBook: false,
        bookFocusPct: 0,
        gazeTarget: 'no_book_visible',
        gazeX: 0,
        gazeY: 0,
        yawSigned: 0,
        pitchRatio: 0.55,
        state: 'distracted',
        stateReason: 'Eye & book vision model offline — cannot confirm book reading',
      };
    }

    ctx.drawImage(video, 0, 0, 64, 48);
    const frame = ctx.getImageData(0, 0, 64, 48).data;

    let centerLuma = 0;
    let centerCount = 0;
    let motionDiff = 0;

    for (let y = 8; y < 40; y++) {
      for (let x = 16; x < 48; x++) {
        const idx = (y * 64 + x) * 4;
        const luma = 0.299 * frame[idx] + 0.587 * frame[idx + 1] + 0.114 * frame[idx + 2];
        centerLuma += luma;
        centerCount++;
        if (this.prevFrameData) {
          motionDiff += Math.abs(frame[idx] - this.prevFrameData[idx]);
        }
      }
    }

    const avgLuma = centerLuma / Math.max(1, centerCount);
    const avgMotion = this.prevFrameData ? motionDiff / Math.max(1, centerCount) : 5;
    this.prevFrameData = new Uint8ClampedArray(frame);

    if (avgLuma < 14) {
      return {
        engineMode: 'motion-fallback',
        objectDetectorReady: false,
        facePresent: false,
        eyeOpennessPct: 20,
        headAligned: false,
        bookDetected: false,
        bookConfidencePct: 0,
        phoneDetected: false,
        detectedBoxes: [],
        lookingAtBook: false,
        bookFocusPct: 0,
        gazeTarget: 'no_face',
        gazeX: 0,
        gazeY: 0,
        yawSigned: 0,
        pitchRatio: 0.55,
        state: 'away',
        stateReason: 'Camera view too dark or lens covered',
      };
    }

    if (avgMotion < 0.85) {
      this.stillCounter++;
    } else {
      this.stillCounter = 0;
    }

    if (this.stillCounter > 25) {
      return {
        engineMode: 'motion-fallback',
        objectDetectorReady: false,
        facePresent: false,
        eyeOpennessPct: 40,
        headAligned: false,
        bookDetected: false,
        bookConfidencePct: 0,
        phoneDetected: false,
        detectedBoxes: [],
        lookingAtBook: false,
        bookFocusPct: 0,
        gazeTarget: 'no_face',
        gazeX: 0,
        gazeY: 0,
        yawSigned: 0,
        pitchRatio: 0.55,
        state: 'away',
        stateReason: 'No movement detected for an extended period',
      };
    }

    return {
      engineMode: 'motion-fallback',
      objectDetectorReady: false,
      facePresent: true,
      eyeOpennessPct: 75,
      headAligned: false,
      bookDetected: false,
      bookConfidencePct: 0,
      phoneDetected: false,
      detectedBoxes: [],
      lookingAtBook: false,
      bookFocusPct: 0,
      gazeTarget: 'no_book_visible',
      gazeX: 0,
      gazeY: 0,
      yawSigned: 0,
      pitchRatio: 0.55,
      state: 'distracted',
      stateReason: 'AI Eye & Book vision initializing or unavailable — cannot confirm book yet',
    };
  }

  dispose(): void {
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
    if (this.objectDetector) {
      this.objectDetector.close();
      this.objectDetector = null;
    }
    this.objectDetectorReady = false;
    this.prevFrameData = null;
    this.smoothedInitialized = false;
    this.smoothOverlay = null;
    this.cachedBoxes = [];
  }
}

export function playGentleCountdownChime(volumePct = 75, softTick = false): void {
  const normalizedVol = Math.max(0, Math.min(100, volumePct)) / 100;
  if (normalizedVol <= 0) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const peakGain = Math.max(0.008, normalizedVol * (softTick ? 0.08 : 0.11));

    const playBell = (freq: number, startOffset: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
      gain.gain.linearRampToValueAtTime(peakGain, ctx.currentTime + startOffset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + startOffset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + dur + 0.03);
    };

    if (softTick) {
      playBell(587.33, 0, 0.22);
    } else {
      playBell(523.25, 0, 0.28);
      playBell(659.25, 0.18, 0.34);
      playBell(783.99, 0.38, 0.45);
    }
  } catch {
    // Ignore audio context restriction errors
  }
}

export function playFocusNudge(
  kind: 'drowsy' | 'distracted' | 'off_book' | 'no_book' | 'break' | 'countdown',
  speakVoice: boolean,
  remainingMinutes = 15,
  breakMinutes = 10,
  volumePct = 75
): void {
  const normalizedVol = Math.max(0, Math.min(100, volumePct)) / 100;

  if (normalizedVol > 0) {
    if (kind === 'countdown') {
      playGentleCountdownChime(volumePct, false);
    } else {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const peakGain = Math.max(0.01, normalizedVol * 0.18);
          const playTone = (freq: number, startOffset: number, dur: number) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = kind === 'break' ? 'triangle' : 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(peakGain, ctx.currentTime + startOffset);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + dur);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + startOffset);
            osc.stop(ctx.currentTime + startOffset + dur + 0.02);
          };

          if (kind === 'drowsy') {
            playTone(740, 0, 0.22);
            playTone(880, 0.26, 0.28);
          } else if (kind === 'break') {
            playTone(523, 0, 0.18);
            playTone(659, 0.2, 0.25);
          } else {
            playTone(580, 0, 0.28);
          }
        }
      } catch {
        // Ignore audio context restriction errors
      }
    }
  }

  if (speakVoice && normalizedVol > 0 && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const minsText = Math.max(1, Math.round(remainingMinutes));
      const brkText = Math.max(5, Math.round(breakMinutes));
      let msg = '';
      if (kind === 'drowsy') {
        msg = `Drowsiness detected! Open your eyes and focus actively on your book for ${minsText} more minutes before your ${brkText}-minute break.`;
      } else if (kind === 'no_book') {
        msg = `No book detected in camera view. Place your book in front of you and read actively for ${minsText} more minutes.`;
      } else if (kind === 'off_book') {
        msg = `Please look back at your book! Keep your eyes focused on your study material for ${minsText} more minutes before your ${brkText}-minute break.`;
      } else if (kind === 'break') {
        msg = `Great work! This study block is complete. Enjoy your ${brkText}-minute break.`;
      } else if (kind === 'countdown') {
        msg = `${minsText} ${minsText === 1 ? 'minute' : 'minutes'} remaining before your ${brkText}-minute study break. Keep going smoothly.`;
      } else {
        msg = `Stay focused and return to your book! Only ${minsText} minutes remaining before your ${brkText}-minute break.`;
      }
      const utter = new SpeechSynthesisUtterance(preparePronunciationText(msg));
      const sweetVoice = pickSweetBrowserVoice('english');
      if (sweetVoice) {
        utter.voice = sweetVoice;
        utter.lang = sweetVoice.lang;
      } else {
        utter.lang = 'en-GB';
      }
      utter.rate = 0.94;
      utter.pitch = 1.07;
      utter.volume = Math.max(0.1, normalizedVol);
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors
    }
  }
}
