import { DataType } from "@/data/DataType.enum"
import { Model } from "@/data/models/Model"

export interface Note extends Model<DataType.Note> {
  content: string
  editedSha?: string
  // The note's path, stored so a cached snapshot can find its latest version
  // even when its (old) sha is no longer in the repo file list.
  path?: string
}

export interface PublicNoteListItem {
  did: string
  rkey: string
  title: string
  publishedAt: string
  createdAt: string
  /** Plain-text opening of the note, from the API. Absent until indexed. */
  excerpt?: string | null
}

export interface PublicNote extends PublicNoteListItem {
  content: string
}
