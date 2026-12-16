import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "SMARTDESK AI | Customer Inquiry Assistant", description: "AI-powered customer inquiry assistant and management dashboard." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
