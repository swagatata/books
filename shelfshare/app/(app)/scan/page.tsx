import { ScanUploader } from "@/components/ScanUploader";

export const metadata = { title: "Scan a shelf" };

export default function ScanPage() {
  return (
    <main className="px-4 py-6">
      <h1 className="font-serif text-2xl text-shelf-700 dark:text-shelf-200">Scan a shelf</h1>
      <ScanUploader />
    </main>
  );
}
