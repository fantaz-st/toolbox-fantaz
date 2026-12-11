import ClipMaskGenerator from "./ClipMaskGenerator.jsx";

export const metadata = {
  title: "CSS Clip Mask Generator | Fantaz Web Toolbox",
  description: "Create and preview CSS clip-path shapes and polygon masks.",
};

export default function ClipMaskGeneratorPage() {
  return (
    <main className="flexbox-main">
      <p className="tool-eyebrow">Fantaz Web Toolbox · CSS styling</p>
      <h1>Clip Mask Generator</h1>
      <p className="tool-description">
        Choose a preset or edit polygon points to build a copyable CSS clip-path.
      </p>
      <ClipMaskGenerator />
    </main>
  );
}
