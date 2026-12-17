import { Link } from "react-router-dom";
import { useAccount, useCatalog, useRepo } from "../data/hooks";
import { ProfileForm } from "../features/profile";
import { paths } from "../lib/paths";
import { usePageTitle } from "../Shell";
import { Loading } from "../pages/NotFound";

export default function Profile() {
  usePageTitle("Profile and branding");
  const repo = useRepo();
  const catalog = useCatalog();
  const { data: account } = useAccount();
  if (!catalog || !account) return <Loading />;
  const c = account.contractor;
  return (
    <div className="r2-pro-page r2-pro-narrow">
      <header className="r2-pro-head">
        <div><h1 className="r2-h2">Profile and branding</h1><p className="r2-muted">What homeowners see on your page and on the band under every ad.</p></div>
        <Link className="r2-link" to={paths.company(c.slug)}>See my public page</Link>
      </header>
      <ProfileForm catalog={catalog} submitLabel="Save changes" onSave={(input) => repo.updateProfile(input)}
        initial={{ name: c.name, tradeSlugs: c.tradeSlugs, citySlug: c.citySlugs[0], otherCitySlugs: c.citySlugs.slice(1), phone: c.phone, email: account.email, initials: c.initials, logo: c.logo ?? "", about: c.about }} />
    </div>
  );
}
