import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"Path TD League · Community standings",description:"Compare Vanilla and INFINITE wave records from Windows and Retroid players.",icons:{icon:"/favicon.svg"}};
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="en"><body>{children}</body></html>;
}
