"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db, resetContactsTable } from "@/db";
import { Contact } from "@/types";
import { getContactsFromCSV } from "@/services/csvReaderService";
import { LogViewerHandle } from "@/components/LogViewer";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

// Define specific color types for better type safety and clarity
interface Logger {
  codeColor: "green" | "red" | "yellow" | "info";
  message: string;
}

interface LoaderContactsProps {
  logViewerRef: React.RefObject<LogViewerHandle>;
}

export function LoaderContacts({ logViewerRef }: LoaderContactsProps) {
  const contacts = useLiveQuery(() => db.contacts.toArray()) || [];

  async function addContact(contact: Contact) {
    const { number, status } = contact;
    try {
      const identifier = await db.contacts.add({
        number,
        status,
      });

      logViewerRef.current?.addLog({
        codeColor: "info",
        message: `Contacto añadido con id ${identifier}`,
      });
      return identifier;
    } catch (error) {
      // Y también los errores
      logViewerRef.current?.addLog({
        codeColor: "red",
        message: `Fallo al añadir contacto: ${contact.number}, error: ${error}`,
      });
      throw error;
    }
  }

  async function getContacts() {
    const allContacts: Contact[] = await getContactsFromCSV(
      "/data-files/contacts.csv"
    );
    for (const contact of allContacts) {
      try {
        const existing = await db.contacts.get(contact.number);
        if (existing) {
          logViewerRef.current?.addLog({
            codeColor: "yellow",
            message: `El contacto ${contact.number} ya existe. Omitiendo.`,
          });
          continue; // Skip to the next contact
        }
        await addContact(contact);
      } catch (error) {
        logViewerRef.current?.addLog({
          codeColor: "red",
          message: `Fallo al procesar contacto: ${contact.number}, error: ${error}`,
        });
        continue; // Skip to the next contact
      }
    }
  }

  function downloadContactsCSV() {
    const headers = ["number", "status"];
    const rows = contacts.map(contact => [contact.number, contact.status]);

    let csvContent = "data:text/csv;charset=utf-8," 
      + headers.join(",") + "\n"
      + rows.map(e => e.join(",")).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "contacts.csv");
    document.body.appendChild(link); // Required for FF

    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="flex flex-col gap-4 h-full">
      <h3 className="font-semibold">Carga de Contactos</h3>
      <Button variant="outline" onClick={getContacts}>
        Load Contacts
      </Button>
      <Button onClick={resetContactsTable}>
        Reset Contacts
      </Button>
      <Table>
        <TableCaption>Contacts from DB</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Numero</TableHead>
            <TableHead>Estado</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {contacts.map((contact) => (
            <TableRow key={contact.number}>
              <TableCell>{contact.number}</TableCell>
              <TableCell>{contact.status}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Button onClick={downloadContactsCSV}>Descargar en CSV</Button>
    </div>
  );
}
