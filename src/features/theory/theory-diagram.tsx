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
  | 'present-continuous'
  | 'past-simple'
  | 'past-continuous'
  | 'present-perfect'
  | 'present-perfect-continuous'
  | 'past-perfect'
  | 'past-perfect-continuous';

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

  if (variant === 'past-perfect-continuous') {
    return (
      <section aria-label={t('label')} className='my-8 grid gap-3 sm:grid-cols-3'>
        <div className='rounded-2xl border border-primary/30 bg-accent/60 p-4'>
          <Activity className='size-5 text-primary' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('pastPerfectContinuous.form')}</p>
          <p className='font-mono text-lg font-semibold'>{t('pastPerfectContinuous.formValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('pastPerfectContinuous.formExample')}</p>
        </div>
        <div className='rounded-2xl border border-warning/30 bg-warning/5 p-4'>
          <Clock3 className='size-5 text-warning' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('pastPerfectContinuous.duration')}</p>
          <p className='font-mono text-lg font-semibold'>{t('pastPerfectContinuous.durationValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('pastPerfectContinuous.durationExample')}</p>
        </div>
        <div className='rounded-2xl border bg-card p-4'>
          <CircleHelp className='size-5 text-muted-foreground' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('pastPerfectContinuous.result')}</p>
          <p className='font-mono text-lg font-semibold'>{t('pastPerfectContinuous.resultValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('pastPerfectContinuous.resultExample')}</p>
        </div>
      </section>
    );
  }

  if (variant === 'past-perfect') {
    return (
      <section aria-label={t('label')} className='my-8 grid gap-3 sm:grid-cols-3'>
        <div className='rounded-2xl border border-primary/30 bg-accent/60 p-4'>
          <Activity className='size-5 text-primary' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('pastPerfect.form')}</p>
          <p className='font-mono text-lg font-semibold'>{t('pastPerfect.formValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('pastPerfect.formExample')}</p>
        </div>
        <div className='rounded-2xl border border-warning/30 bg-warning/5 p-4'>
          <Clock3 className='size-5 text-warning' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('pastPerfect.earlier')}</p>
          <p className='font-mono text-lg font-semibold'>{t('pastPerfect.earlierValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('pastPerfect.earlierExample')}</p>
        </div>
        <div className='rounded-2xl border bg-card p-4'>
          <CircleHelp className='size-5 text-muted-foreground' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('pastPerfect.reference')}</p>
          <p className='font-mono text-lg font-semibold'>{t('pastPerfect.referenceValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('pastPerfect.referenceExample')}</p>
        </div>
      </section>
    );
  }

  if (variant === 'present-perfect-continuous') {
    return (
      <section aria-label={t('label')} className='my-8 grid gap-3 sm:grid-cols-3'>
        <div className='rounded-2xl border border-primary/30 bg-accent/60 p-4'>
          <Activity className='size-5 text-primary' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('presentPerfectContinuous.form')}</p>
          <p className='font-mono text-lg font-semibold'>{t('presentPerfectContinuous.formValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('presentPerfectContinuous.formExample')}</p>
        </div>
        <div className='rounded-2xl border border-warning/30 bg-warning/5 p-4'>
          <Clock3 className='size-5 text-warning' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('presentPerfectContinuous.result')}</p>
          <p className='font-mono text-lg font-semibold'>{t('presentPerfectContinuous.resultValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('presentPerfectContinuous.resultExample')}</p>
        </div>
        <div className='rounded-2xl border bg-card p-4'>
          <CircleHelp className='size-5 text-muted-foreground' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('presentPerfectContinuous.duration')}</p>
          <p className='font-mono text-lg font-semibold'>{t('presentPerfectContinuous.durationValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>
            {t('presentPerfectContinuous.durationExample')}
          </p>
        </div>
      </section>
    );
  }

  if (variant === 'present-perfect') {
    return (
      <section aria-label={t('label')} className='my-8 grid gap-3 sm:grid-cols-3'>
        <div className='rounded-2xl border border-primary/30 bg-accent/60 p-4'>
          <Activity className='size-5 text-primary' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('presentPerfect.form')}</p>
          <p className='font-mono text-lg font-semibold'>{t('presentPerfect.formValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('presentPerfect.formExample')}</p>
        </div>
        <div className='rounded-2xl border border-warning/30 bg-warning/5 p-4'>
          <Clock3 className='size-5 text-warning' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('presentPerfect.result')}</p>
          <p className='font-mono text-lg font-semibold'>{t('presentPerfect.resultValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('presentPerfect.resultExample')}</p>
        </div>
        <div className='rounded-2xl border bg-card p-4'>
          <CircleHelp className='size-5 text-muted-foreground' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('presentPerfect.experience')}</p>
          <p className='font-mono text-lg font-semibold'>{t('presentPerfect.experienceValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('presentPerfect.experienceExample')}</p>
        </div>
      </section>
    );
  }

  if (variant === 'past-continuous') {
    return (
      <section aria-label={t('label')} className='my-8 grid gap-3 sm:grid-cols-3'>
        <div className='rounded-2xl border border-primary/30 bg-accent/60 p-4'>
          <Activity className='size-5 text-primary' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('pastContinuous.form')}</p>
          <p className='font-mono text-lg font-semibold'>{t('pastContinuous.formValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('pastContinuous.formExample')}</p>
        </div>
        <div className='rounded-2xl border border-warning/30 bg-warning/5 p-4'>
          <Clock3 className='size-5 text-warning' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('pastContinuous.process')}</p>
          <p className='font-mono text-lg font-semibold'>{t('pastContinuous.processValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('pastContinuous.processExample')}</p>
        </div>
        <div className='rounded-2xl border bg-card p-4'>
          <ArrowRight className='size-5 text-muted-foreground' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('pastContinuous.interruption')}</p>
          <p className='font-mono text-lg font-semibold'>{t('pastContinuous.interruptionValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('pastContinuous.interruptionExample')}</p>
        </div>
      </section>
    );
  }

  if (variant === 'past-simple') {
    return (
      <section aria-label={t('label')} className='my-8 grid gap-3 sm:grid-cols-3'>
        <div className='rounded-2xl border border-primary/30 bg-accent/60 p-4'>
          <CircleDot className='size-5 text-primary' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('pastSimple.regular')}</p>
          <p className='font-mono text-lg font-semibold'>{t('pastSimple.regularValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('pastSimple.regularExample')}</p>
        </div>
        <div className='rounded-2xl border border-warning/30 bg-warning/5 p-4'>
          <Target className='size-5 text-warning' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('pastSimple.irregular')}</p>
          <p className='font-mono text-lg font-semibold'>{t('pastSimple.irregularValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('pastSimple.irregularExample')}</p>
        </div>
        <div className='rounded-2xl border bg-card p-4'>
          <CircleHelp className='size-5 text-muted-foreground' />
          <p className='mt-3 text-xs text-muted-foreground'>{t('pastSimple.questions')}</p>
          <p className='font-mono text-lg font-semibold'>{t('pastSimple.questionsValue')}</p>
          <p className='mt-2 text-xs leading-5 text-muted-foreground'>{t('pastSimple.questionsExample')}</p>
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
