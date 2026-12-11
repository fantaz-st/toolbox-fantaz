import GridPlayground from "../components/GridPlayground.jsx";

export const metadata = {
  title: "CSS Grid Playground | Fantaz Web Toolbox",
  description: "Experiment with CSS Grid properties and copy the resulting CSS.",
};

export default function GridPage() {
  return (
    <main className="flexbox-main">
      <p className="tool-eyebrow">Fantaz Web Toolbox · Layout tools</p>
      <h1>CSS Grid Playground</h1>
      <p className="tool-description">
        Adjust the grid and its items to explore CSS Grid behavior, then copy the CSS.
      </p>
      <GridPlayground />
    </main>
  );
}
