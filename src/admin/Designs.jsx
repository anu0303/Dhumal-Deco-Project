import AdminDesigns from "../components/AdminDesigns";
import { PageHeader } from "./ui";

// ✅ Our Designs — photos of the decorator's work, shown to customers under each package
export default function Designs() {
  return (
    <div>
      <PageHeader title="Our Designs" subtitle="Upload photos of your work — customers pick them as the theme for that package" />
      <AdminDesigns />
    </div>
  );
}
