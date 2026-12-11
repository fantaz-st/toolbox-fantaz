import FaviconGenerator from "./FaviconGenerator.jsx";

export const metadata = {
  title: "Next.js Favicon Generator | Fantaz Web Toolbox",
  description: "Generate a complete set of icons and manifest files for a Next.js project.",
};

export default function FaviconGeneratorPage() {
  return (
    <main className="flexbox-main">
      <p className="tool-eyebrow">Fantaz Web Toolbox · Project assets</p>
      <h1>Next.js Favicon Generator</h1>
      <p className="tool-description">
        Upload one image to create ready-to-copy App Router icons and a web app manifest.
      </p>
      <FaviconGenerator />
    </main>
  );
}
