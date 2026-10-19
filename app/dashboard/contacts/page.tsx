import { Suspense } from "react";
import type { Metadata } from "next";
import ContactsView from "@/components/workspace/ContactsView";
import { getContacts } from "@/lib/workspace-data";

export const metadata: Metadata = {
  title: "Contacts | EventFlow Forms",
};

async function ContactsContent() {
  const contacts = await getContacts();

  return (
    <>
      <h1 className="font-dela text-3xl font-normal leading-tight text-[#0b1437] sm:text-4xl">
        People behind the responses.
      </h1>
      <p className="mt-4 text-lg text-[#5b6478]">
        Real details collected through your forms. One place to stay connected.
      </p>

      <div className="mt-10">
        <ContactsView contacts={contacts} />
      </div>
    </>
  );
}

export default function ContactsPage() {
  return (
    <Suspense fallback={null}>
      <ContactsContent />
    </Suspense>
  );
}