import { SiteChrome } from "@/components/site/SiteChrome";

export default function SiteLayout({ children }: LayoutProps<"/[locale]">) {
  return <SiteChrome>{children}</SiteChrome>;
}
