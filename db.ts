import Dexie, { type EntityTable } from "dexie"
import { Contact, Worker } from "@/types"


const db = new Dexie("Database") as Dexie & {
  contacts: EntityTable<
    Contact,
    "number" // primary key "number" (for the typings only)
  >
  workers: EntityTable<
    Worker,
    "instancia" // primary key "instancia" (for the typings only)
  >
}

// Schema declaration:
db.version(1).stores({
  contacts: "number, status", // primary key "number" (for the runtime!)
  workers: "instancia, key, server, entrenamiento, activo, status"
})

// clean db for testing purposes
function resetDatabase() {
  db.contacts.clear().then(() => {
    console.log("Contacts table cleared")
  })
  db.workers.clear().then(() => {
    console.log("Workers table cleared")
  })
}

function resetContactsTable() {
  db.contacts.clear().then(() => {
    console.log("Contacts table cleared")
  })
}

function resetWorkersTable() {
  db.workers.clear().then(() => {
    console.log("Workers table cleared")
  })
}

export { db, resetDatabase, resetContactsTable, resetWorkersTable }
