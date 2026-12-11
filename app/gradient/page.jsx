import GradientGenerator from "./GradientGenerator.jsx";

export const metadata = {
  title: "CSS Gradient Generator | Fantaz Web Toolbox",
  description: "Create and preview linear, radial, and conic CSS gradients.",
};

export default function GradientGeneratorPage() {
  return (
    <main className="flexbox-main">
      <p className="tool-eyebrow">Fantaz Web Toolbox · CSS styling</p>
      <h1>CSS Gradient Generator</h1>
      <p className="tool-description">
        Create linear, radial, and conic gradients with editable color stops.
      </p>
      <GradientGenerator />
    </main>
  );
}
