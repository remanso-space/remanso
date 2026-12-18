import { DataType } from "@/data/DataType.enum"
import { Model } from "@/data/models/Model"

export interface FavoriteRepo extends Model<DataType.FavoriteRepo> {
  isFavorite: boolean
  isPrivate: boolean
  name: string
  /** ISO date of the last star or unstar. Absent on favorites saved before the space sync. */
  updatedAt?: string
}
