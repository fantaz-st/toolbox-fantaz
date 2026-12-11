import FlexboxPlayground from "../components/FlexboxPlayground.jsx";

export const metadata = {
  title: "Flexbox Playground | Fantaz Web Toolbox",
  description: "Experiment with CSS Flexbox properties and copy the resulting CSS.",
};

export default function FlexboxPage() {
  return (
    <main className="flexbox-main">
      <p className="tool-eyebrow">Fantaz Web Toolbox · Layout tools</p>
      <h1>Flexbox Playground</h1>
      <p className="tool-description">
        Adjust the container and items to explore Flexbox behavior, then copy the CSS.
      </p>
      <FlexboxPlayground />
    </main>
  );
}
