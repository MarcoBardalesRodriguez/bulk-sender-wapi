"use client";

import { useState } from "react";
import { db, resetContactsTable } from "@/db";
import { Contact } from "@/types";
import { getContactsFromCSV } from "@/services/csvReaderService";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

// Define specific color types for better type safety and clarity
interface Logger {
  codeColor: "green" | "red" | "yellow" | "info";
  message: string;
}

// Helper function to get Tailwind CSS classes based on log type
const getLogItemClasses = (codeColor: Logger['codeColor']) => {
  switch (codeColor) {
    case 'green':
      return 'border-l-green-500 bg-green-900 text-green-200';
    case 'red':
      return 'border-l-red-500 bg-red-900 text-red-200';
    case 'yellow':
      return 'border-l-yellow-500 bg-yellow-900 text-yellow-200';
    case 'info':
    default: // Default style for general information logs
      return 'border-l-blue-500 bg-blue-900 text-blue-200';
  }
}
export function LoaderContacts() {
  const [localLoger, setLocalLogger] = useState<Logger[]>([]);

  async function addContact(contact: Contact) {
    const { number, status } = contact;
    try {
      const identifier = await db.contacts.add({
        number,
        status,
      });

      // logger info with identifier
      setLocalLogger((prev) => [
        { codeColor: "info", message: `Contact added with id ${identifier}` },
        ...prev,
      ]);
      return identifier;
    } catch (error) {
      setLocalLogger((prev) => [
        {
          codeColor: "red",
          message: `Failed to add contact: ${contact.number}, error: ${error}`,
        },
        ...prev,
      ]);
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
          setLocalLogger((prev) => [
            {
              codeColor: "yellow", // Already exists is a warning
              message: `Contact with number ${contact.number} already exists. Skipping.`,
            },
            ...prev,
          ]);
          continue; // Skip to the next contact
        }
        await addContact(contact);
      } catch (error) {
        setLocalLogger((prev) => [
          {
            codeColor: "red",
            message: `Failed to process contact: ${contact.number}, error: ${error}`,
          },
          ...prev,
        ]);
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
        {localLoger.map((log, index) => (
          // Applied dynamic styling based on log type for better visual distinction
          <div key={index} className={`flex items-center p-2 my-1 rounded-md border-l-4 ${getLogItemClasses(log.codeColor)}`}>
            {/* Used font-mono and text-sm for a log-like appearance */}
            <span className="font-mono text-xs">{log.message}</span>
          </div>
        ))}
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
