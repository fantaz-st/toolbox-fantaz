import Link from "next/link";

const tools = [
  {
    href: "/screenshot",
    category: "Capture",
    title: "Website Screenshot",
    description: "Capture a full-page or viewport screenshot with device and custom size options.",
  },
  {
    href: "/flexbox",
    category: "CSS layout",
    title: "Flexbox Playground",
    description: "Explore Flexbox settings with a live preview and copyable CSS.",
  },
  {
    href: "/grid",
    category: "CSS layout",
    title: "CSS Grid Playground",
    description: "Build a grid visually, adjust its layout, and copy the generated CSS.",
  },
  {
    href: "/meta-preview",
    category: "SEO & sharing",
    title: "Open Graph / Meta Preview",
    description: "Preview search and social cards, edit metadata, and copy the tags.",
  },
  {
    href: "/favicon-generator",
    category: "Project assets",
    title: "Next.js Favicon Generator",
    description: "Create a ready-to-copy App Router icon bundle and web app manifest.",
  },
  {
    href: "/gradient",
    category: "CSS styling",
    title: "CSS Gradient Generator",
    description: "Build linear, radial, and conic gradients with editable color stops.",
  },
  {
    href: "/clip-mask",
    category: "CSS styling",
    title: "Clip Mask Generator",
    description: "Create custom clip-path shapes and copy the resulting CSS.",
  },
  {
    href: "/image-tools",
    category: "Image processing",
    title: "Image & Photo Tools",
    description:
      "Resize, crop, convert, optimize, and watermark images in your browser.",
  },
];

export default function Home() {
  return (
    <main className="home-main">
      <p className="tool-eyebrow">Fantaz Web Toolbox</p>
      <h1>Quick links</h1>
      <p className="tool-description">
        Handy tools for building, styling, and checking websites.
      </p>
      <nav className="tool-cards" aria-label="Web tools">
        {tools.map((tool, index) => (
          <Link className="tool-card" href={tool.href} key={tool.href}>
            <span className="tool-card-number" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="tool-card-category">{tool.category}</span>
            <span className="tool-card-title">{tool.title}</span>
            <span className="tool-card-description">{tool.description}</span>
            <span className="tool-card-arrow" aria-hidden="true">→</span>
          </Link>
        ))}
      </nav>
    </main>
  );
}
