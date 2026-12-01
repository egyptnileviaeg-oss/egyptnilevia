import { SiteChrome } from "@/components/site/SiteChrome";

export default function HomeLayout({ children }: LayoutProps<"/[locale]">) {
  return <SiteChrome overlayHeader>{children}</SiteChrome>;
}
