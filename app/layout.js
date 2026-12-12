import { Poppins } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

export const metadata = {
  title: "İzmir Nöbetçi Eczane Bulucu | Erişilebilir Kamu Hizmeti",
  description: "65+ yaş bireyler ve yakınları için konum tabanlı, erişilebilir nöbetçi eczane rehberi.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="tr">
      <body className={poppins.className}>{children}</body>
    </html>
  );
}