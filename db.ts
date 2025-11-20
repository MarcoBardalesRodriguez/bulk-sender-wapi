import Dexie, { type EntityTable } from "dexie"
import { Contact } from "@/types"


const db = new Dexie("Database") as Dexie & {
  contacts: EntityTable<
    Contact,
    "number" // primary key "number" (for the typings only)
  >
}

// Schema declaration:
db.version(1).stores({
  contacts: "number, status", // primary key "number" (for the runtime!)
})

// clean db for testing purposes
function clearDatabase() {
  db.contacts.clear().then(() => {
    console.log("Database cleared")
  })
}

export { db, clearDatabase }
