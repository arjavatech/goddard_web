import { useState, useEffect, Fragment, type ComponentType, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle, Star, CheckSquare, Radio, AlignLeft, AlertCircle } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { getSurvey, getMyResponse, type MyAnswerData, type SurveyDetail } from '../../services/api/surveys';
import { cn } from '../../lib/utils';
import { useUserContext } from '../../contexts/UserContext';
import { AdminLayout } from '../admin/AdminLayout';
import { EmployeeLayout } from '../employee/EmployeeLayout';
import { ParentLayout } from '../parent/ParentLayout';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function AnswerCard({ answer }: { answer: MyAnswerData }) {
  const { question_type, question_text, options, value, values } = answer;

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-3">
      <p className="text-sm font-bold text-slate-900 leading-snug">{question_text}</p>

      {/* Single choice */}
      {question_type === 'single_choice' && options && (
        <div className="space-y-2">
          {options.map((opt, i) => {
            const selected = opt === value;
            return (
              <div key={i} className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all',
                selected
                  ? 'border-[#0F2D52] bg-[#EFF5FB]'
                  : 'border-slate-100 bg-slate-50'
              )}>
                <div className={cn(
                  'w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center',
                  selected ? 'border-[#0F2D52]' : 'border-slate-300'
                )}>
                  {selected && <div className="w-2 h-2 rounded-full bg-[#0F2D52]" />}
                </div>
                <span className={cn('text-sm', selected ? 'text-[#0F2D52] font-semibold' : 'text-slate-500')}>{opt}</span>
                {selected && <CheckCircle className="h-4 w-4 text-[#0F2D52] ml-auto shrink-0" />}
              </div>
            );
          })}
        </div>
      )}

      {/* Multiple choice */}
      {question_type === 'multiple_choice' && options && (
        <div className="space-y-2">
          {options.map((opt, i) => {
            const selected = values?.includes(opt) ?? false;
            return (
              <div key={i} className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all',
                selected ? 'border-[#0F2D52] bg-[#EFF5FB]' : 'border-slate-100 bg-slate-50'
              )}>
                <div className={cn(
                  'w-4 h-4 rounded border-2 shrink-0 flex items-center justify-center',
                  selected ? 'border-[#0F2D52] bg-[#0F2D52]' : 'border-slate-300'
                )}>
                  {selected && (
                    <svg className="h-2.5 w-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
                <span className={cn('text-sm', selected ? 'text-[#0F2D52] font-semibold' : 'text-slate-500')}>{opt}</span>
                {selected && <CheckCircle className="h-4 w-4 text-[#0F2D52] ml-auto shrink-0" />}
              </div>
            );
          })}
        </div>
      )}

      {/* Text answer */}
      {question_type === 'text' && (
        <div className="bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm text-slate-700 leading-relaxed min-h-[60px]">
          {value || <span className="text-slate-400 italic">No answer provided</span>}
        </div>
      )}

      {/* Rating */}
      {question_type === 'rating' && (
        <div className="flex items-center gap-1.5">
          {Array.from({ length: 5 }, (_, i) => {
            const filled = i < Number(value ?? 0);
            return (
              <Star
                key={i}
                className={cn('h-7 w-7 transition-colors', filled ? 'text-amber-400 fill-amber-400' : 'text-slate-200')}
              />
            );
          })}
          {value && (
            <span className="ml-2 text-sm font-semibold text-slate-600">{value} / 5</span>
          )}
        </div>
      )}
    </div>
  );
}

export function SurveyResponseView({ noLayout = false }: { noLayout?: boolean } = {}) {
  const navigate = useNavigate();
  const { surveyId } = useParams<{ surveyId: string }>();
  const { userData } = useUserContext();
  const role = userData?.role?.toLowerCase() ?? 'parent';
  const Layout = (role === 'admin' || role === 'superadmin'
    ? AdminLayout
    : role === 'employee'
      ? EmployeeLayout
      : ParentLayout) as ComponentType<{ children: ReactNode }>;
  const W = (noLayout ? Fragment : Layout) as ComponentType<{ children: ReactNode }>;

  const [survey, setSurvey] = useState<SurveyDetail | null>(null);
  const [myResponse, setMyResponse] = useState<{ submitted_at: string; answers: MyAnswerData[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!surveyId) return;
    Promise.all([getSurvey(surveyId), getMyResponse(surveyId)])
      .then(([surveyData, responseData]) => {
        setSurvey(surveyData);
        setMyResponse(responseData);
      })
      .catch(() => setError('Could not load your response. Please try again.'))
      .finally(() => setLoading(false));
  }, [surveyId]);

  if (loading) {
    return (
      <W>
        <div className="container mx-auto px-4 py-16 max-w-2xl space-y-4 animate-pulse">
          <div className="h-10 bg-slate-100 rounded-2xl" />
          <div className="h-32 bg-slate-100 rounded-2xl" />
          {[1, 2, 3].map(i => <div key={i} className="h-24 bg-slate-100 rounded-2xl" />)}
        </div>
      </W>
    );
  }

  if (error || !survey || !myResponse) {
    return (
      <W>
        <div className="container mx-auto px-4 py-16 max-w-2xl text-center space-y-4">
          <AlertCircle className="h-12 w-12 text-slate-300 mx-auto" />
          <p className="text-slate-600 font-semibold">{error ?? 'Response not found.'}</p>
          <Button variant="outline" onClick={() => navigate(-1)} className="rounded-xl">
            <ArrowLeft className="h-4 w-4 mr-1" /> Go Back
          </Button>
        </div>
      </W>
    );
  }

  return (
    <W>
    <div className="container mx-auto px-2 sm:px-4 py-0 pb-16">
      {/* Header */}
      <div className="flex items-center gap-3 mt-16 sm:mt-4 mb-6 bg-white p-4 sm:p-5 rounded-2xl border border-slate-100 shadow-xs">
        <Button variant="outline" size="sm" onClick={() => navigate(-1)} className="rounded-xl shrink-0">
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
        <div className="min-w-0">
          <h1 className="text-base font-extrabold text-[#0F2D52] truncate">{survey.title}</h1>
          <p className="text-xs text-slate-400">Your submitted response</p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto space-y-4">
        {/* Submitted banner */}
        <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-100 rounded-2xl px-5 py-3">
          <CheckCircle className="h-5 w-5 text-emerald-500 shrink-0" />
          <div>
            <p className="text-sm font-bold text-emerald-800">Response Submitted</p>
            <p className="text-xs text-emerald-600 mt-0.5">Submitted on {formatDate(myResponse.submitted_at)}</p>
          </div>
        </div>

        {/* Question type legend */}
        <div className="flex flex-wrap gap-3 text-xs text-slate-500 px-1">
          <span className="flex items-center gap-1"><Radio className="h-3.5 w-3.5" /> Single choice</span>
          <span className="flex items-center gap-1"><CheckSquare className="h-3.5 w-3.5" /> Multiple choice</span>
          <span className="flex items-center gap-1"><AlignLeft className="h-3.5 w-3.5" /> Text</span>
          <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5" /> Rating</span>
        </div>

        {/* Answers */}
        {myResponse.answers.map((answer, i) => (
          <div key={answer.question_id} className="space-y-1">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wide px-1">Question {i + 1}</p>
            <AnswerCard answer={answer} />
          </div>
        ))}
      </div>
    </div>
    </W>
  );
}
