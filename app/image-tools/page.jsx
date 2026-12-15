import ImagePress from "./ImagePress.jsx";

export const metadata = {
  title: "Image & Photo Tools | Fantaz Web Toolbox",
  description:
    "Resize, crop, convert, optimize, and watermark images in your browser.",
};

export default function ImageToolsPage() {
  return (
    <div className="image-tools-page">
      <div className="image-tools-heading">
        <p className="tool-eyebrow">Image processing</p>
        <h1>Image &amp; photo tools</h1>
        <p className="tool-description">
          Resize, convert, optimize, or watermark images. Processing
          happens locally in your browser.
        </p>
      </div>
      <ImagePress />
    </div>
  );
}
