export interface RepoBase {
  id: string
  name: string
  /** GitHub login of the user or organization that owns the repo. Absent on favorites saved before it was recorded. */
  owner?: string
  isPrivate: boolean
}
