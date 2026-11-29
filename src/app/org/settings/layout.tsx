import SettingsNav from "./SettingsNav";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="st">
      <header className="page-head"><div className="titles"><h1>Settings</h1></div></header>
      <div className="st-body">
        <SettingsNav />
        <div className="st-main">{children}</div>
      </div>
    </div>
  );
}
