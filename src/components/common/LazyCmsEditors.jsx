import { lazy, Suspense } from "react";

const LazyRichTextEditor = lazy(() =>
  import("./RichTextEditor")
);

const LazyContentBlockEditor = lazy(() =>
  import("./ContentBlockEditor")
);

function EditorFallback() {
  return (
    <div
      role="status"
      className="p-4 text-sm text-brand-muted"
    >
      Loading editor...
    </div>
  );
}

export function RichTextEditor(props) {
  return (
    <Suspense fallback={<EditorFallback />}>
      <LazyRichTextEditor {...props} />
    </Suspense>
  );
}

export function ContentBlockEditor(props) {
  return (
    <Suspense fallback={<EditorFallback />}>
      <LazyContentBlockEditor {...props} />
    </Suspense>
  );
}