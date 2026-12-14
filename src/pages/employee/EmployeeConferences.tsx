import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { CalendarDays, ArrowLeft, Users, CheckCircle2, ChevronRight } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { useUserContext } from '../../contexts/UserContext';
import { cn } from '../../lib/utils';
import {
  listConferences, getStudentBookings,
  type ConferenceListItem, type StudentBookingStatus,
} from '../../services/api/conferences';

function formatDate(d: string) {
  if (!d) return '';
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

function formatDateShort(d: string) {
  if (!d) return '';
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// ── Classroom booking status panel ───────────────────────────────────────────

function ClassroomPanel({ conferenceId, classroomId, classroomName }: {
  conferenceId: string; classroomId: string; classroomName: string;
}) {
  const [statuses, setStatuses] = useState<StudentBookingStatus[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getStudentBookings(conferenceId, classroomId)
      .then(data => { setStatuses(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [conferenceId, classroomId]);

  const booked = statuses.filter(s => s.is_booked).length;

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#0F2D52]/10 flex items-center justify-center">
            <Users className="h-4 w-4 text-[#0F2D52]" />
          </div>
          <div>
            <p className="font-semibold text-slate-900 text-sm">{classroomName}</p>
            <p className="text-xs text-slate-400">{booked} of {statuses.length} booked</p>
          </div>
        </div>
        {!loading && (
          <span className={cn(
            'text-xs font-semibold rounded-full px-3 py-1',
            booked === statuses.length && statuses.length > 0 ? 'bg-emerald-100 text-emerald-700' :
            booked > 0 ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'
          )}>
            {booked}/{statuses.length}
          </span>
        )}
      </div>

      {loading ? (
        <div className="p-5 space-y-2">
          {[1, 2, 3].map(i => <div key={i} className="h-7 bg-slate-100 rounded animate-pulse" />)}
        </div>
      ) : statuses.length === 0 ? (
        <p className="p-5 text-sm text-slate-400">No students enrolled in this classroom.</p>
      ) : (
        <ol className="divide-y divide-slate-50 px-5 py-3 list-none space-y-0">
          {statuses.map((s, i) => (
            <li key={i} className="flex items-center gap-2.5 py-2 text-sm">
              <span className="text-xs text-slate-400 w-5 text-right flex-shrink-0">{i + 1}.</span>
              <span className={cn('font-medium flex-1', s.is_booked ? 'text-slate-800' : 'text-slate-500')}>
                {s.child_name}
              </span>
              {s.is_booked ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-100 text-emerald-700 rounded-full px-2 py-0.5">
                  <CheckCircle2 className="h-2.5 w-2.5" /> Booked
                </span>
              ) : (
                <span className="text-[11px] font-medium text-slate-400">Not Yet Booked</span>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// ── Conference detail view ────────────────────────────────────────────────────

function ConferenceDetailView({ conference, onBack }: { conference: ConferenceListItem; onBack: () => void }) {
  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <button onClick={onBack} className="flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors">
        <ArrowLeft className="h-4 w-4" /> Back to Conferences
      </button>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {conference.image_url && (
          <img src={conference.image_url} alt="" className="w-full h-36 object-cover" />
        )}
        <div className="p-5">
          <h2 className="text-xl font-extrabold text-slate-900 mb-1">{conference.title}</h2>
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-3">
            <CalendarDays className="h-4 w-4 text-slate-400" />
            {formatDate(conference.conference_date)}
          </div>
          {conference.description && (
            <p className="text-sm text-slate-500">{conference.description}</p>
          )}
        </div>
      </div>

      <p className="text-xs font-bold uppercase tracking-widest text-slate-400 px-1">Student Booking Status</p>

      {conference.classroom_tags.map(tag => (
        <ClassroomPanel
          key={tag.classroom_id}
          conferenceId={conference.id}
          classroomId={tag.classroom_id}
          classroomName={tag.classroom_name}
        />
      ))}
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────

export function EmployeeConferences() {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const { userData, schoolSubdomain } = useUserContext();
  const navigate = useNavigate();
  const location = useLocation();

  const [conferences, setConferences] = useState<ConferenceListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ConferenceListItem | null>(null);

  const schoolPrefix = `/${schoolSlug || schoolSubdomain || 'goddard'}`;

  const load = useCallback(async () => {
    if (!userData?.schoolId) return;
    setLoading(true);
    try { setConferences(await listConferences(userData.schoolId)); }
    catch { }
    finally { setLoading(false); }
  }, [userData?.schoolId]);

  useEffect(() => { load(); }, [load]);

  // Support direct URL navigation to a conference
  useEffect(() => {
    const parts = location.pathname.split('/');
    const confIdx = parts.indexOf('conferences');
    if (confIdx !== -1 && parts[confIdx + 1]) {
      const id = parts[confIdx + 1];
      const match = conferences.find(c => c.id === id);
      if (match) setSelected(match);
    }
  }, [conferences, location.pathname]);

  if (selected) {
    return (
      <div className="container mx-auto px-2 sm:px-4 py-0 pb-12 mt-16 sm:mt-4">
        <ConferenceDetailView conference={selected} onBack={() => {
          setSelected(null);
          navigate(`${schoolPrefix}/teacher/conferences`);
        }} />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-2 sm:px-4 py-0 pb-12 space-y-4">
      <div className="flex items-center gap-3 mt-16 sm:mt-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-100 shadow-xs">
        <div className="h-10 w-10 rounded-xl bg-[#EFF5FB] flex items-center justify-center shrink-0">
          <CalendarDays className="h-5 w-5 text-[#0F2D52]" />
        </div>
        <div>
          <h1 className="text-lg font-extrabold text-[#0F2D52]">Conferences</h1>
          <p className="text-xs text-slate-500 mt-0.5">View conference schedules and student booking status</p>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 animate-pulse h-36" />
          ))}
        </div>
      ) : conferences.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-14 text-center">
          <CalendarDays className="h-10 w-10 mx-auto mb-4 text-slate-200" />
          <p className="font-semibold text-slate-500">No conferences scheduled</p>
          <p className="text-sm text-slate-400 mt-1">Check back later for upcoming conferences.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {conferences.map(conf => {
            const bookingRate = conf.total_slots > 0 ? Math.round((conf.booked_slots / conf.total_slots) * 100) : 0;
            return (
              <div key={conf.id}
                className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col cursor-pointer"
                onClick={() => {
                  setSelected(conf);
                  navigate(`${schoolPrefix}/teacher/conferences/${conf.id}`);
                }}>
                {conf.image_url && (
                  <img src={conf.image_url} alt="" className="w-full h-28 object-cover" />
                )}
                <div className="p-5 flex-1 space-y-3">
                  <div>
                    <h3 className="font-extrabold text-slate-900 leading-snug">{conf.title}</h3>
                    <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-500">
                      <CalendarDays className="h-3.5 w-3.5" /> {formatDateShort(conf.conference_date)}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {conf.classroom_tags.map(t => (
                      <span key={t.classroom_id} className="text-xs bg-[#EFF5FB] text-[#0F2D52] rounded-full px-2.5 py-0.5 font-medium">
                        {t.classroom_name}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${bookingRate}%` }} />
                    </div>
                    <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">{conf.booked_slots}/{conf.total_slots} booked</span>
                  </div>
                </div>
                <div className="px-5 pb-4">
                  <Button variant="outline" className="w-full rounded-xl text-[#0F2D52] border-[#0F2D52]/30 hover:bg-[#EFF5FB] gap-1.5">
                    View Booking Status <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
