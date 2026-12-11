import MetaPreview from "./MetaPreview.jsx";

export const metadata = {
  title: "Open Graph / Meta Preview | Fantaz Web Toolbox",
  description: "Preview and edit a page's search and social metadata.",
};

export default function MetaPreviewPage() {
  return (
    <main className="flexbox-main">
      <p className="tool-eyebrow">Fantaz Web Toolbox · SEO & sharing</p>
      <h1>Open Graph / Meta Preview</h1>
      <p className="tool-description">
        Fetch or enter page metadata, preview search and social cards, and copy the tags.
      </p>
      <MetaPreview />
    </main>
  );
}
