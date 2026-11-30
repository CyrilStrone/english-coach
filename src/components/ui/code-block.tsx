import { codeLanguageLabel, highlightCode } from '@local/lib/shiki';
import { cn } from '@local/lib/utils';

import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

export function CodeBlock({
  className,
  code,
  language,
  title,
}: {
  className?: string;
  code: string;
  language?: string;
  title?: string;
}) {
  const { t } = useTranslation('translation', { keyPrefix: 'codeBlock' });
  const [html, setHtml] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setHtml(null);

    highlightCode(code, language)
      .then((result) => {
        if (active) setHtml(result);
      })
      .catch(() => {
        // Offline or a missing language chunk: the plain block below stays.
      });

    return () => {
      active = false;
    };
  }, [code, language]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const label = title ?? codeLanguageLabel(language);

  return (
    <div className={cn('code-block overflow-hidden rounded-xl border bg-card', className)}>
      <div className='flex items-center justify-between gap-2 border-b bg-muted/40 px-3 py-1.5'>
        <span className='truncate font-mono text-[11px] font-medium tracking-wide text-muted-foreground uppercase'>
          {label}
        </span>
        <button
          aria-label={copied ? t('copied') : t('copy')}
          className='inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
          onClick={() => void copy()}
          title={copied ? t('copied') : t('copy')}
          type='button'
        >
          {copied ? <Check className='size-3.5' /> : <Copy className='size-3.5' />}
          <span className='sr-only'>{copied ? t('copied') : t('copy')}</span>
        </button>
      </div>
      {html ? (
        <>
          {/* biome-ignore lint/security/noDangerouslySetInnerHtml: Shiki escapes the source before wrapping it in spans. */}
          <div dangerouslySetInnerHTML={{ __html: html }} />
        </>
      ) : (
        <pre>{code}</pre>
      )}
    </div>
  );
}
