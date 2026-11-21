import { pageContext } from "@/lib/page";
import { Card, PageHeader, SectionTitle } from "@/components/ui";
import { DeleteAccount } from "./delete";

export const metadata = { title: "Privacy" };

export default async function Privacy() {
  const { t, locale } = await pageContext();
  const sq = locale === "sq";
  return (
    <>
      <PageHeader title={t.settings.privacy} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle>{sq ? "Si përdoren të dhënat" : "How your data is used"}</SectionTitle>
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
            <li>{sq ? "Profili yt është privat. Nuk ka profile publike." : "Your profile is private. There are no public profiles."}</li>
            <li>{sq ? "Data e lindjes, shtetësia, klasa dhe gjuhët përdoren vetëm për kontrollin e kualifikimit." : "Date of birth, citizenship, grade and languages are used only for eligibility checks."}</li>
            <li>{sq ? "Kur përdor asistentin AI, fushat përkatëse të profilit dhe pyetja dërgohen te ofruesi i AI për përgjigjen." : "When you use the AI assistant, relevant profile fields and your question are sent to the AI provider to generate the answer."}</li>
            <li>{sq ? "Dokumentet ruhen në hapësirë private; shkarkimi kërkon link që skadon pas 60 sekondash." : "Documents are kept in private storage; downloads use links that expire after 60 seconds."}</li>
          </ul>
        </Card>
        <Card>
          <SectionTitle>{t.settings.export}</SectionTitle>
          <p className="mb-3 text-sm text-ink-muted">{t.settings.exportDesc}</p>
          <a href="/api/v1/me/export" className="inline-flex min-h-11 items-center rounded-lg border border-paper-line px-4 text-sm font-medium hover:bg-paper" download>{t.settings.export}</a>
        </Card>
        <Card className="border-bad-soft lg:col-span-2">
          <SectionTitle>{t.settings.deleteAccount}</SectionTitle>
          <p className="mb-3 text-sm text-ink-muted">{t.settings.deleteDesc}</p>
          <DeleteAccount label={t.settings.deleteAccount} confirmLabel={t.settings.deleteConfirm} />
        </Card>
      </div>
    </>
  );
}
