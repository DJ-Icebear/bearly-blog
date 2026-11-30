import { CONFIG } from "site.config"
import { getTextContent, getDateValue, getBlockValue } from "notion-utils"
import { NotionAPI } from "notion-client"
import { CollectionPropertySchemaMap, BlockMap } from "notion-types"
import { customMapImageUrl } from "./customMapImageUrl"

async function getPageProperties(
  id: string,
  blockMap: BlockMap,
  schema: CollectionPropertySchemaMap
) {
  const api = new NotionAPI({ apiBaseUrl: CONFIG.notionConfig.apiBaseUrl })

  const blockValues = getBlockValue(blockMap[id])
  if (!blockValues) throw `Missing block for pageId: ${id}`

  const rawProperties = Object.entries(blockValues?.properties || [])
  const excludeProperties = ["date", "select", "multi_select", "person", "file"]
  const properties: any = {}

  for (let i = 0; i < rawProperties.length; i++) {
    const [key, val]: any = rawProperties[i]
    properties.id = id
    if (schema[key]?.type && !excludeProperties.includes(schema[key].type)) {
      properties[schema[key].name] = getTextContent(val)
    } else {
      switch (schema[key]?.type) {
        case "file": {
          try {
            const url: string = val[0][1][0][1]
            const newurl = customMapImageUrl(url, blockValues)
            properties[schema[key].name] = newurl
          } catch (error) {
            properties[schema[key].name] = undefined
          }
          break
        }
        case "date": {
          const dateProperty: any = getDateValue(val)
          delete dateProperty.type
          properties[schema[key].name] = dateProperty
          break
        }
        case "select": {
          const selects = getTextContent(val)
          if (selects[0]?.length) {
            properties[schema[key].name] = selects.split(",")
          }
          break
        }
        case "multi_select": {
          const selects = getTextContent(val)
          if (selects[0]?.length) {
            properties[schema[key].name] = selects.split(",")
          }
          break
        }
        case "person": {
          const rawUsers = val.flat()

          const users = []
          for (let i = 0; i < rawUsers.length; i++) {
            if (rawUsers[i][0][1]) {
              const userId = rawUsers[i][0]
              // The public notion.site API can't look up users (400), so fall
              // back to the id on the post. Values must be null, not undefined,
              // or Next.js fails to serialize the page props.
              let resValue: any = null
              try {
                const res: any = await api.getUsers(userId)
                const record = res?.recordMapWithRoles?.notion_user?.[userId[1]]
                resValue = getBlockValue(record) ?? null
              } catch {
                resValue = null
              }
              const fullName = [resValue?.family_name, resValue?.given_name]
                .filter(Boolean)
                .join("")
              const user = {
                id: resValue?.id ?? userId[1] ?? null,
                name: resValue?.name || fullName || null,
                profile_photo: resValue?.profile_photo || null,
              }
              users.push(user)
            }
          }
          properties[schema[key].name] = users
          break
        }
        default:
          break
      }
    }
  }
  return properties
}

export { getPageProperties as default }
