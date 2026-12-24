const map = {
  pending: ["Waiting for an answer", "bg-ground"], accepted: ["Hired", "bg-lime"], completed: ["Finished", "bg-olive text-paper"], rejected: ["Not chosen", "bg-paper ring-1 ring-inset ring-moss"],
  open: ["Open", "bg-lime"], closed: ["Closed", "bg-ground"],
} as const;
export const Status = ({ value }: { value: keyof typeof map }) => <span className={`inline-block whitespace-nowrap rounded-md px-2.5 py-1 text-sm font-bold ${map[value][1]}`}>{map[value][0]}</span>;
export const Contact = ({ name, email, phone }: { name: string | null; email: string | null; phone: string | null }) => (
  <p className="mt-4 rounded-lg bg-lime px-4 py-3"><strong>Get in touch with {name}</strong><br />
    {email && <a className="underline underline-offset-4" href={`mailto:${email}`}>{email}</a>}
    {phone && <> or <a className="underline underline-offset-4" href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a></>}
  </p>
);
