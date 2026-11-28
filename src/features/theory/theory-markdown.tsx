import { isValidElement } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import rehypeSlug from 'rehype-slug';
import remarkGfm from 'remark-gfm';

import { TheoryDiagram, type TheoryDiagramVariant } from './theory-diagram';

const components: Components = {
  h2: ({ node, children, ...props }) => {
    const id = node?.properties?.id;
    return (
      <h2
        className='mt-12 scroll-mt-24 border-b pb-2 text-2xl font-semibold tracking-tight first:mt-0'
        id={typeof id === 'string' ? id : undefined}
        {...props}
      >
        {children}
      </h2>
    );
  },
  h3: ({ node, children, ...props }) => {
    const id = node?.properties?.id;
    return (
      <h3 className='mt-8 scroll-mt-24 text-lg font-semibold' id={typeof id === 'string' ? id : undefined} {...props}>
        {children}
      </h3>
    );
  },
  h4: ({ children, ...props }) => (
    <h4 className='mt-6 text-base font-semibold' {...props}>
      {children}
    </h4>
  ),
  p: ({ children, ...props }) => (
    <p className='mt-4 text-[15px] leading-7 text-foreground/85' {...props}>
      {children}
    </p>
  ),
  strong: ({ children, ...props }) => (
    <strong className='font-semibold text-foreground' {...props}>
      {children}
    </strong>
  ),
  ul: ({ children, ...props }) => (
    <ul className='mt-3 list-disc space-y-1.5 pl-6 text-[15px] leading-7 text-foreground/85' {...props}>
      {children}
    </ul>
  ),
  ol: ({ children, ...props }) => (
    <ol className='mt-3 list-decimal space-y-1.5 pl-6 text-[15px] leading-7 text-foreground/85' {...props}>
      {children}
    </ol>
  ),
  li: ({ children, ...props }) => (
    <li className='pl-1' {...props}>
      {children}
    </li>
  ),
  blockquote: ({ children, ...props }) => (
    <blockquote
      className='my-6 rounded-r-xl border-l-4 border-primary bg-accent/40 px-4 py-3 text-[15px] leading-7 text-foreground/85 [&>p]:mt-0'
      {...props}
    >
      {children}
    </blockquote>
  ),
  table: ({ children, ...props }) => (
    <div className='my-6 overflow-x-auto rounded-xl border'>
      <table className='w-full border-collapse text-sm' {...props}>
        {children}
      </table>
    </div>
  ),
  thead: ({ children, ...props }) => (
    <thead className='bg-muted/60' {...props}>
      {children}
    </thead>
  ),
  tbody: ({ children, ...props }) => (
    <tbody className='divide-y' {...props}>
      {children}
    </tbody>
  ),
  tr: ({ children, ...props }) => <tr {...props}>{children}</tr>,
  th: ({ children, ...props }) => (
    <th className='border-b px-3 py-2 text-left font-medium whitespace-nowrap' {...props}>
      {children}
    </th>
  ),
  td: ({ children, ...props }) => (
    <td className='px-3 py-2 align-top text-foreground/85' {...props}>
      {children}
    </td>
  ),
  hr: (props) => <hr className='my-10 border-border' {...props} />,
  a: ({ href, children, ...props }) => (
    <a
      className='font-medium text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary'
      href={href}
      rel={href?.startsWith('http') ? 'noreferrer' : undefined}
      target={href?.startsWith('http') ? '_blank' : undefined}
      {...props}
    >
      {children}
    </a>
  ),
  pre: ({ children, ...props }) => {
    const child = Array.isArray(children) ? children[0] : children;

    if (isValidElement<{ className?: string }>(child)) {
      const className = child.props.className ?? '';
      const diagram = className.match(
        /language-theory-(timeline|branches|present-simple|articles|have-got|present-continuous|past-simple|past-continuous|present-perfect|present-perfect-continuous|past-perfect|past-perfect-continuous)/,
      );

      if (diagram) {
        return <TheoryDiagram variant={diagram[1] as TheoryDiagramVariant} />;
      }
    }

    return (
      <pre
        className='my-6 overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-xs leading-6 text-zinc-100'
        {...props}
      >
        {children}
      </pre>
    );
  },
  code: ({ className, children, ...props }) => {
    const isBlock = Boolean(className?.includes('language-')) || String(children).includes('\n');

    return (
      <code
        className={
          isBlock ? 'font-mono' : 'rounded-md border bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground'
        }
        {...props}
      >
        {children}
      </code>
    );
  },
};

export function TheoryMarkdown({ markdown }: { markdown: string }) {
  return (
    <div className='theory-markdown'>
      <ReactMarkdown components={components} rehypePlugins={[rehypeSlug]} remarkPlugins={[remarkGfm]}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
