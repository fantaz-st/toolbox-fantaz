"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tools = [
  { href: "/", label: "Quick Links" },
  { href: "/screenshot", label: "Website Screenshot" },
  { href: "/flexbox", label: "Flexbox Playground" },
  { href: "/grid", label: "CSS Grid Playground" },
  { href: "/meta-preview", label: "Meta Preview" },
  { href: "/favicon-generator", label: "Favicon Generator" },
  { href: "/gradient", label: "CSS Gradients" },
  { href: "/clip-mask", label: "Clip Mask" },
  { href: "/image-tools", label: "Image Tools" },
];

export default function ToolboxNav() {
  const pathname = usePathname();

  return (
    <header className="toolbox-nav">
      <Link className="toolbox-brand" href="/">
        Fantaz Web Toolbox
      </Link>
      <nav className="toolbox-links" aria-label="Toolbox">
        {tools.map((tool) => (
          <Link
            key={tool.href}
            href={tool.href}
            aria-current={pathname === tool.href ? "page" : undefined}
          >
            {tool.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
