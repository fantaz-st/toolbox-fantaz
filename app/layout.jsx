import "./globals.css";
import ToolboxNav from "./components/ToolboxNav.jsx";

export const metadata = {
  title: "Fantaz Web Toolbox",
  description: "Useful browser-based tools from Fantaz.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <ToolboxNav />
        {children}
      </body>
    </html>
  );
}
