"use client";

import { useState } from "react";
import { db, resetContactsTable } from "@/db";
import { Contact } from "@/types";
import { getContactsFromCSV } from "@/services/csvReaderService";
import { LogViewerHandle } from "@/components/LogViewer";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

// Define specific color types for better type safety and clarity
interface Logger {
  codeColor: "green" | "red" | "yellow" | "info";
  message: string;
}

interface LoaderContactsProps {
  logViewerRef: React.RefObject<LogViewerHandle>;
}

export function LoaderContacts({ logViewerRef }: LoaderContactsProps) {
  const [localLoger, setLocalLogger] = useState<Logger[]>([]);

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

  return (
    <div className="flex flex-col gap-4 h-full">
      <h3 className="font-semibold">Carga de Contactos</h3>
      <Button variant="outline" onClick={getContacts}>
        Load Contacts
      </Button>
      <Button onClick={resetContactsTable}>
        Reset Contacts
      </Button>
      {/* Applied dark background and adjusted padding for better log readability */}
      <ScrollArea className="h-full w-full rounded-md border bg-gray-100 p-4">

        <br />
        <br />
        <br />
        <br />
        <br />
        <br />
      </ScrollArea>
    </div>
  );
}
