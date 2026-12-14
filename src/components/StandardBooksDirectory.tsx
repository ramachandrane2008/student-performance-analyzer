import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  GraduationCap,
  Loader2,
  MessageSquareText,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  INDIAN_STATES_AND_BOARDS,
  STANDARDS,
  StudentProfile,
  getDisplayBoardName,
  getStateBoardDetails,
} from '../lib/boards';
import {
  BOARD_CATALOG_OPTIONS,
  BookBoardFilter,
  BookStreamTag,
  StandardBookEntry,
  buildStandardBooksDirectory,
  mapProfileBoardToCatalogFilter,
} from '../lib/standardBooksCatalog';

interface StandardBooksDirectoryProps {
  profile: StudentProfile;
  onAskDoubtAboutBook?: (book: StandardBookEntry, specificChapter?: string) => void;
  onStudyBookWithTeacher?: (subject: string) => void;
  onAddBookToSchedule?: (book: StandardBookEntry) => void;
}

interface GeneratedChapterPreview {
  chapterTitle: string;
  summary: string;
  content: string;
  keyFormulas: string[];
  examTips: string[];
}

export const StandardBooksDirectory: React.FC<StandardBooksDirectoryProps> = ({
  profile,
  onAskDoubtAboutBook,
  onStudyBookWithTeacher,
  onAddBookToSchedule,
}) => {
  const [standardFilter, setStandardFilter] = useState<string>('ALL');
  const [boardFilter, setBoardFilter] = useState<BookBoardFilter>(() =>
    mapProfileBoardToCatalogFilter(profile.board)
  );
  const [selectedState, setSelectedState] = useState<string>(profile.state || 'Maharashtra');
  const [streamFilter, setStreamFilter] = useState<'ALL' | BookStreamTag>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    setBoardFilter(mapProfileBoardToCatalogFilter(profile.board));
    if (profile.state) {
      setSelectedState(profile.state);
    }
  }, [profile.id, profile.board, profile.state]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [addedBookId, setAddedBookId] = useState<string | null>(null);
  const [expandedBookIds, setExpandedBookIds] = useState<Record<string, boolean>>({});
  const [activeChapterKey, setActiveChapterKey] = useState<string | null>(null);
  const [chapterNotesMap, setChapterNotesMap] = useState<Record<string, GeneratedChapterPreview>>({});
  const [loadingChapterKey, setLoadingChapterKey] = useState<string | null>(null);
  const [chapterErrorMap, setChapterErrorMap] = useState<Record<string, string>>({});

  const boardDisplay = getDisplayBoardName(
    profile.board,
    profile.state,
    profile.customBoard,
    profile.country
  );
  const selectedStateInfo = useMemo(() => getStateBoardDetails(selectedState), [selectedState]);

  const groups = useMemo(
    () =>
      buildStandardBooksDirectory({
        standardFilter,
        boardFilter,
        searchQuery,
        studentState: selectedState,
        streamFilter,
      }),
    [standardFilter, boardFilter, searchQuery, selectedState, streamFilter]
  );

  const totalBooksCount = useMemo(
    () => groups.reduce((acc, g) => acc + g.books.length, 0),
    [groups]
  );

  const toggleBookChapters = (bookId: string) => {
    setExpandedBookIds((prev) => ({ ...prev, [bookId]: !prev[bookId] }));
  };

  const toggleGroupChapters = (books: StandardBookEntry[], expand: boolean) => {
    setExpandedBookIds((prev) => {
      const next = { ...prev };
      for (const b of books) {
        next[b.id] = expand;
      }
      return next;
    });
  };

  const handleLoadChapterNotes = async (book: StandardBookEntry, chapterName: string) => {
    const key = `${book.id}::${chapterName}`;
    setActiveChapterKey((cur) => (cur === key ? null : key));
    if (chapterNotesMap[key]) return;

    setLoadingChapterKey(key);
    setChapterErrorMap((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });

    try {
      const res = await fetch('/api/generate-chapter-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: book.subject,
          chapterTopic: `${chapterName} (${book.title})`,
          standard: book.standard,
          board: book.boardLabel,
          state: book.boardTag === 'STATE' ? selectedState : undefined,
          studentName: profile.studentName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChapterErrorMap((prev) => ({
          ...prev,
          [key]:
            typeof data?.error === 'string'
              ? data.error
              : 'Unable to fetch full chapter notes right now. Tap Ask Doubt to explore this chapter.',
        }));
        return;
      }
      setChapterNotesMap((prev) => ({
        ...prev,
        [key]: {
          chapterTitle: String(data.chapterTitle || chapterName),
          summary: String(data.summary || ''),
          content: String(data.content || ''),
          keyFormulas: Array.isArray(data.keyFormulas) ? data.keyFormulas : [],
          examTips: Array.isArray(data.examTips) ? data.examTips : [],
        },
      }));
    } catch {
      setChapterErrorMap((prev) => ({
        ...prev,
        [key]: 'Connection issue loading chapter notes. Use Ask Doubt below to study this topic.',
      }));
    } finally {
      setLoadingChapterKey((cur) => (cur === key ? null : cur));
    }
  };

  const handleCopyTextList = async (targetStd?: string) => {
    const targetGroups = targetStd ? groups.filter((g) => g.standard === targetStd) : groups;
    if (targetGroups.length === 0) return;

    const lines: string[] = [];
    for (const grp of targetGroups) {
      lines.push(`=== ${grp.standard} (${grp.stageLabel}) ===`);
      grp.books.forEach((b, idx) => {
        lines.push(
          `${idx + 1}. [${b.boardLabel}] ${b.subject}${b.partLabel ? ` (${b.partLabel})` : ''}: ${b.title} — ${b.publisherOrAuthor}`
        );
        lines.push(`   Chapters (${b.chapters.length}): ${b.chapters.join(' | ')}`);
      });
      lines.push('');
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n').trim());
      setCopiedKey(targetStd || 'ALL');
      window.setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleDownloadCsv = () => {
    const rows = [
      [
        'Standard',
        'Stage',
        'Board',
        'Subject',
        'Part / Volume',
        'Stream',
        'Category',
        'Book Title',
        'Publisher / Author',
        'Chapter Count',
        'Chapters Included',
        'Notes',
      ],
    ];
    for (const grp of groups) {
      for (const b of grp.books) {
        rows.push([
          grp.standard,
          grp.stageLabel,
          b.boardLabel,
          b.subject,
          b.partLabel || 'Full Volume',
          b.streamTag || 'All',
          b.category,
          b.title,
          b.publisherOrAuthor,
          String(b.chapters.length),
          b.chapters.join(' | '),
          b.notes,
        ]);
      }
    }
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `full-books-set-${boardFilter.toLowerCase()}-${standardFilter === 'ALL' ? 'all-std' : standardFilter.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleAddSchedule = (book: StandardBookEntry) => {
    onAddBookToSchedule?.(book);
    setAddedBookId(book.id);
    window.setTimeout(() => {
      setAddedBookId((cur) => (cur === book.id ? null : cur));
    }, 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              All Boards Full Book Set (Class 1 to Class 12 &amp; University)
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 tabular-nums">
              <span>{BOARD_CATALOG_OPTIONS.length} Education Boards</span>
              <span aria-hidden="true">·</span>
              <span>{groups.length} standards displayed</span>
              <span aria-hidden="true">·</span>
              <span>{totalBooksCount} subject textbooks &amp; PYQ sets</span>
              <span aria-hidden="true">·</span>
              <span>Profile: {profile.standard} ({boardDisplay})</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setBoardFilter('ALL');
                setStandardFilter('ALL');
                setStreamFilter('ALL');
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 whitespace-nowrap shrink-0"
            >
              Show All Boards &amp; Std
            </button>

            <button
              type="button"
              onClick={() => {
                setBoardFilter(mapProfileBoardToCatalogFilter(profile.board));
                setStandardFilter(profile.standard);
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 whitespace-nowrap shrink-0"
            >
              My Class ({profile.standard.replace(' (Board)', '')})
            </button>

            <button
              type="button"
              onClick={() => handleCopyTextList()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {copiedKey === 'ALL' ? (
                <Check className="w-3.5 h-3.5 text-teal-700" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-blue-700" />
              )}
              <span>{copiedKey === 'ALL' ? 'Copied List' : 'Copy Full Set'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* All 12 Boards Selector */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-600">
            Select Education Board (All 12 Supported Boards)
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setBoardFilter('ALL')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                boardFilter === 'ALL'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All 12 Boards
            </button>
            {BOARD_CATALOG_OPTIONS.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBoardFilter(b.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  boardFilter === b.id
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
                title={b.fullName}
              >
                {b.shortLabel}
              </button>
            ))}
          </div>
        </div>

        {/* Standard / Class Selector */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-600">Select Standard / Class</div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStandardFilter('ALL')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                standardFilter === 'ALL'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All Std (1–12+)
            </button>
            {STANDARDS.map((std) => (
              <button
                key={std}
                type="button"
                onClick={() => setStandardFilter(std)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  standardFilter === std
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {std.replace(' (Board)', '').replace('Undergraduate ', 'UG ')}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Indian State Board Picker when State Boards or All Boards selected */}
        {(boardFilter === 'STATE' || boardFilter === 'ALL') && (
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="text-xs font-medium text-slate-600">
              Indian State Board Textbooks (Select State / UT)
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                'Maharashtra',
                'Uttar Pradesh',
                'Bihar',
                'Gujarat',
                'Rajasthan',
                'Madhya Pradesh',
                'Tamil Nadu',
                'Karnataka',
                'West Bengal',
                'Kerala',
                'Andhra Pradesh',
                'Telangana',
                'Odisha',
                'Punjab',
              ].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setSelectedState(st);
                    if (boardFilter !== 'STATE') setBoardFilter('STATE');
                  }}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    selectedState === st && boardFilter === 'STATE'
                      ? 'bg-blue-700 text-white'
                      : selectedState === st
                      ? 'bg-slate-800 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* State Board Selector + Stream Filter + Search */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center pt-2 border-t border-slate-100">
          {(boardFilter === 'STATE' || boardFilter === 'ALL') && (
            <div className="md:col-span-4">
              <label className="sr-only" htmlFor="state-board-books-select">
                Indian State Board Textbook Publisher
              </label>
              <select
                id="state-board-books-select"
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
              >
                {INDIAN_STATES_AND_BOARDS.map((s) => (
                  <option key={s.state} value={s.state}>
                    State Board: {s.state} ({s.shortCode})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div
            className={
              boardFilter === 'STATE' || boardFilter === 'ALL'
                ? 'md:col-span-3'
                : 'md:col-span-4'
            }
          >
            <label className="sr-only" htmlFor="stream-books-select">
              Filter by Stream
            </label>
            <select
              id="stream-books-select"
              value={streamFilter}
              onChange={(e) => setStreamFilter(e.target.value as 'ALL' | BookStreamTag)}
              className="w-full min-h-[42px] px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
            >
              <option value="ALL">All Streams (Core + Sci / Comm / Arts)</option>
              <option value="Science">Science (PCM / PCB)</option>
              <option value="Commerce">Commerce (Accounts / BST / Eco)</option>
              <option value="Arts">Arts &amp; Humanities</option>
              <option value="CS/AI">Computer Science &amp; AI</option>
            </select>
          </div>

          <div
            className={
              boardFilter === 'STATE' || boardFilter === 'ALL'
                ? 'md:col-span-5 relative'
                : 'md:col-span-8 relative'
            }
          >
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search book, chapter, author (NCERT, Selina, Balbharati, IB, IGCSE)..."
              className="w-full min-h-[42px] pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        {(boardFilter === 'STATE' || boardFilter === 'ALL') && (
          <div className="text-xs text-slate-600">
            Active State Textbook Authority: <span className="font-semibold text-slate-900">{selectedStateInfo.boardName}</span> — Publisher: <span className="font-medium text-slate-800">{selectedStateInfo.textbookPublisher}</span>
          </div>
        )}
      </div>

      {/* Standard Book Groups */}
      {groups.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-medium text-slate-800">
            No books matched your selected filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setStandardFilter('ALL');
              setBoardFilter('ALL');
              setStreamFilter('ALL');
              setSearchQuery('');
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium whitespace-nowrap"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((grp) => {
            const allExpandedInGroup =
              grp.books.length > 0 && grp.books.every((b) => Boolean(expandedBookIds[b.id]));
            return (
            <section
              key={grp.standard}
              className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">
                    {grp.standard}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 mt-0.5 tabular-nums">
                    <span>{grp.stageLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{grp.books.length} individual books</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleGroupChapters(grp.books, !allExpandedInGroup)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {allExpandedInGroup ? (
                      <ChevronUp className="w-3.5 h-3.5 text-blue-700" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-blue-700" />
                    )}
                    <span>{allExpandedInGroup ? 'Hide All Chapters' : 'Expand All Chapters'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyTextList(grp.standard)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {copiedKey === grp.standard ? (
                      <Check className="w-3.5 h-3.5 text-teal-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                    )}
                    <span>
                      {copiedKey === grp.standard
                        ? 'Copied'
                        : `Copy ${grp.standard.replace(' (Board)', '')}`}
                    </span>
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {grp.books.map((book) => {
                  const isExpanded = Boolean(expandedBookIds[book.id]);
                  return (
                    <div key={book.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                            <span className="font-semibold text-blue-800">{book.subject}</span>
                            {book.partLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-slate-900">{book.partLabel}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-slate-700">{book.boardLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{book.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{book.chapters.length} chapters</span>
                            {book.streamTag && book.streamTag !== 'All' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{book.streamTag} Stream</span>
                              </>
                            )}
                          </div>

                          <div className="text-sm font-semibold text-slate-900">
                            {book.title}
                          </div>

                          <p className="text-xs text-slate-600 leading-relaxed">
                            <span className="font-medium text-slate-700">{book.publisherOrAuthor}</span>
                            {' — '}
                            {book.notes}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleBookChapters(book.id)}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-blue-700" />
                            <span>{isExpanded ? 'Hide Chapters' : 'Chapters & Read'}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {onAddBookToSchedule && (
                            <button
                              type="button"
                              onClick={() => handleAddSchedule(book)}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                            >
                              {addedBookId === book.id ? (
                                <Check className="w-3.5 h-3.5 text-teal-700" />
                              ) : (
                                <Plus className="w-3.5 h-3.5 text-slate-600" />
                              )}
                              <span>
                                {addedBookId === book.id ? 'Added' : 'Schedule'}
                              </span>
                            </button>
                          )}

                          {onAskDoubtAboutBook && (
                            <button
                              type="button"
                              onClick={() => onAskDoubtAboutBook(book)}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                            >
                              <MessageSquareText className="w-3.5 h-3.5 text-blue-700" />
                              <span>Ask Doubt</span>
                            </button>
                          )}

                          {onStudyBookWithTeacher && (
                            <button
                              type="button"
                              onClick={() => onStudyBookWithTeacher(book.subject)}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                            >
                              <GraduationCap className="w-3.5 h-3.5" />
                              <span>AI Teacher</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Expandable Full Book Chapter Index & Instant Notes Reader */}
                      {isExpanded && (
                        <div className="pt-2 pl-0 sm:pl-3 border-t border-slate-100 space-y-2.5">
                          <div className="text-xs font-semibold text-slate-700">
                            Full Book Chapter &amp; Unit Index ({book.title})
                          </div>
                          <div className="divide-y divide-slate-100 bg-slate-50 rounded-xl border border-slate-200 px-3.5">
                            {book.chapters.map((chap, idx) => {
                              const cKey = `${book.id}::${chap}`;
                              const isOpen = activeChapterKey === cKey;
                              const isLoading = loadingChapterKey === cKey;
                              const preview = chapterNotesMap[cKey];
                              const chapErr = chapterErrorMap[cKey];
                              return (
                                <div key={cKey} className="py-2.5 space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="text-xs font-medium text-slate-900 tabular-nums">
                                      {/^(Ch|Chapter|Unit|Theme|Section|Book|Part|Paper|Module|Topic|इकाई|अध्याय)\s*[A-Za-z0-9IVX]+[:.\s–-]/i.test(
                                        chap.trim()
                                      )
                                        ? chap
                                        : `${idx + 1}. ${chap}`}
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => handleLoadChapterNotes(book, chap)}
                                        className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-medium text-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
                                      >
                                        {isLoading ? (
                                          <Loader2 className="w-3 h-3 animate-spin" />
                                        ) : (
                                          <Sparkles className="w-3 h-3 text-blue-700" />
                                        )}
                                        <span>
                                          {isOpen ? 'Hide Chapter Notes' : 'Read Full Notes'}
                                        </span>
                                      </button>
                                      {onAskDoubtAboutBook && (
                                        <button
                                          type="button"
                                          onClick={() => onAskDoubtAboutBook(book, chap)}
                                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-medium whitespace-nowrap"
                                        >
                                          Ask Doubt
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {isOpen && isLoading && (
                                    <div className="text-xs text-slate-600 py-2">
                                      Generating full board-aligned chapter study notes...
                                    </div>
                                  )}

                                  {isOpen && chapErr && (
                                    <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                                      {chapErr}
                                    </div>
                                  )}

                                  {isOpen && preview && (
                                    <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2 text-xs text-slate-700 leading-relaxed">
                                      <div className="font-bold text-slate-900">
                                        {preview.chapterTitle}
                                      </div>
                                      {preview.summary && (
                                        <p className="font-medium text-slate-800">
                                          {preview.summary}
                                        </p>
                                      )}
                                      <p className="whitespace-pre-line">{preview.content}</p>
                                      {preview.keyFormulas.length > 0 && (
                                        <div className="pt-1">
                                          <div className="font-semibold text-slate-900">
                                            Key Formulas &amp; Rules
                                          </div>
                                          <ul className="list-disc list-inside space-y-0.5 mt-1">
                                            {preview.keyFormulas.map((f, fi) => (
                                              <li key={fi}>{f}</li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}
                                      {preview.examTips.length > 0 && (
                                        <div className="pt-1">
                                          <div className="font-semibold text-slate-900">
                                            Board Exam Tips
                                          </div>
                                          <ul className="list-disc list-inside space-y-0.5 mt-1">
                                            {preview.examTips.map((t, ti) => (
                                              <li key={ti}>{t}</li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
