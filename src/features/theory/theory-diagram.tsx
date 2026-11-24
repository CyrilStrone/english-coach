import {
  Activity,
  ArrowRight,
  Ban,
  CircleDot,
  CircleHelp,
  CircleSlash2,
  Clock3,
  Coffee,
  Lightbulb,
  Repeat,
  ShieldCheck,
  Target,
  User,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

export type TheoryDiagramVariant =
  | 'timeline'
  | 'branches'
  | 'present-simple'
  | 'articles'
  | 'have-got'
  | 'present-continuous';

export function TheoryDiagram({ variant }: { variant: TheoryDiagramVariant }) {
  const { t } = useTranslation('translation', { keyPrefix: 'theory.diagram' });

  if (variant === 'present-simple') {
    return (
      <section aria-label={t('label')} className='my-8 grid gap-3 sm:grid-cols-3'>
        <div className='rounded-2xl border border-primary/30 bg-accent/60 p-4'>
          <Users className='size-5 text-primary' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('presentSimple.base')}</p>
          <p className='font-mono text-lg font-semibold'>{t('presentSimple.baseValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('presentSimple.baseExample')}</p>
        </div>
        <div className='rounded-2xl border border-warning/30 bg-warning/5 p-4'>
          <User className='size-5 text-warning' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('presentSimple.third')}</p>
          <p className='font-mono text-lg font-semibold'>{t('presentSimple.thirdValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('presentSimple.thirdExample')}</p>
        </div>
        <div className='rounded-2xl border bg-card p-4'>
          <CircleHelp className='size-5 text-muted-foreground' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('presentSimple.questions')}</p>
          <p className='font-mono text-lg font-semibold'>{t('presentSimple.questionsValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('presentSimple.questionsExample')}</p>
        </div>
      </section>
    );
  }

  if (variant === 'articles') {
    return (
      <section aria-label={t('label')} className='my-8 grid gap-3 sm:grid-cols-3'>
        <div className='rounded-2xl border border-primary/30 bg-accent/60 p-4'>
          <CircleDot className='size-5 text-primary' />
          <p className='mt-3 font-mono text-lg font-semibold'>{t('articles.indefinite')}</p>
          <p className='mt-1 text-xs text-muted-foreground'>{t('articles.indefiniteDesc')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('articles.indefiniteExample')}</p>
        </div>
        <div className='rounded-2xl border border-warning/30 bg-warning/5 p-4'>
          <Target className='size-5 text-warning' />
          <p className='mt-3 font-mono text-lg font-semibold'>{t('articles.definite')}</p>
          <p className='mt-1 text-xs text-muted-foreground'>{t('articles.definiteDesc')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('articles.definiteExample')}</p>
        </div>
        <div className='rounded-2xl border border-destructive/25 bg-destructive/5 p-4'>
          <CircleSlash2 className='size-5 text-destructive' />
          <p className='mt-3 font-mono text-lg font-semibold'>{t('articles.zero')}</p>
          <p className='mt-1 text-xs text-muted-foreground'>{t('articles.zeroDesc')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('articles.zeroExample')}</p>
        </div>
      </section>
    );
  }

  if (variant === 'present-continuous') {
    return (
      <section aria-label={t('label')} className='my-8 grid gap-3 sm:grid-cols-3'>
        <div className='rounded-2xl border border-primary/30 bg-accent/60 p-4'>
          <Activity className='size-5 text-primary' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('presentContinuous.form')}</p>
          <p className='font-mono text-lg font-semibold'>{t('presentContinuous.formValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('presentContinuous.formExample')}</p>
        </div>
        <div className='rounded-2xl border border-warning/30 bg-warning/5 p-4'>
          <Clock3 className='size-5 text-warning' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('presentContinuous.now')}</p>
          <p className='font-mono text-lg font-semibold'>{t('presentContinuous.nowValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('presentContinuous.nowExample')}</p>
        </div>
        <div className='rounded-2xl border bg-card p-4'>
          <Repeat className='size-5 text-muted-foreground' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('presentContinuous.contrast')}</p>
          <p className='font-mono text-lg font-semibold'>{t('presentContinuous.contrastValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('presentContinuous.contrastExample')}</p>
        </div>
      </section>
    );
  }

  if (variant === 'have-got') {
    return (
      <section aria-label={t('label')} className='my-8 grid gap-3 sm:grid-cols-3'>
        <div className='rounded-2xl border border-primary/30 bg-accent/60 p-4'>
          <CircleDot className='size-5 text-primary' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('haveGot.own')}</p>
          <p className='font-mono text-lg font-semibold'>{t('haveGot.ownValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('haveGot.ownExample')}</p>
        </div>
        <div className='rounded-2xl border border-warning/30 bg-warning/5 p-4'>
          <Coffee className='size-5 text-warning' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('haveGot.action')}</p>
          <p className='font-mono text-lg font-semibold'>{t('haveGot.actionValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('haveGot.actionExample')}</p>
        </div>
        <div className='rounded-2xl border bg-card p-4'>
          <CircleHelp className='size-5 text-muted-foreground' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('haveGot.question')}</p>
          <p className='font-mono text-lg font-semibold'>{t('haveGot.questionValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('haveGot.questionExample')}</p>
        </div>
      </section>
    );
  }

  if (variant === 'branches') {
    return (
      <section aria-label={t('label')} className='my-8 grid gap-3 sm:grid-cols-3'>
        <div className='rounded-2xl border border-primary/30 bg-accent/60 p-4'>
          <ShieldCheck className='size-5 text-primary' />
          <p className='mt-3 text-sm font-semibold'>{t('obligation')}</p>
          <code className='mt-2 inline-block rounded-md bg-card px-2 py-1 font-mono text-xs'>must + V1</code>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('obligationExample')}</p>
        </div>
        <div className='rounded-2xl border border-destructive/25 bg-destructive/5 p-4'>
          <Ban className='size-5 text-destructive' />
          <p className='mt-3 text-sm font-semibold'>{t('prohibition')}</p>
          <code className='mt-2 inline-block rounded-md bg-card px-2 py-1 font-mono text-xs'>mustn't + V1</code>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('prohibitionExample')}</p>
        </div>
        <div className='rounded-2xl border border-warning/30 bg-warning/5 p-4'>
          <Lightbulb className='size-5 text-warning' />
          <p className='mt-3 text-sm font-semibold'>{t('deduction')}</p>
          <code className='mt-2 inline-block rounded-md bg-card px-2 py-1 font-mono text-xs'>must be / must have</code>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('deductionExample')}</p>
        </div>
      </section>
    );
  }

  return (
    <section aria-label={t('label')} className='my-8 rounded-2xl border bg-card p-4 shadow-sm sm:p-6'>
      <div className='grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr]'>
        <div className='rounded-xl bg-muted/50 p-3'>
          <p className='text-[10px] font-medium tracking-wide text-muted-foreground uppercase'>{t('past')}</p>
          <p className='mt-1 text-sm font-medium'>{t('habit')}</p>
        </div>
        <ArrowRight className='mx-auto size-4 rotate-90 text-muted-foreground sm:rotate-0' />
        <div className='rounded-xl border border-primary/30 bg-accent/60 p-3'>
          <p className='text-[10px] font-medium tracking-wide text-primary uppercase'>{t('formula')}</p>
          <p className='mt-1 font-mono text-sm font-semibold'>used to + V1</p>
        </div>
        <ArrowRight className='mx-auto size-4 rotate-90 text-muted-foreground sm:rotate-0' />
        <div className='rounded-xl bg-muted/50 p-3'>
          <p className='text-[10px] font-medium tracking-wide text-muted-foreground uppercase'>{t('now')}</p>
          <p className='mt-1 text-sm font-medium'>{t('noLonger')}</p>
        </div>
      </div>
    </section>
  );
}
