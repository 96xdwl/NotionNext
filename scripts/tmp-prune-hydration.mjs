import fs from 'fs'

// 一次性补丁：精简文章页 hydration JSON 中渲染层不读取的溯源/导航元数据与时间戳。
// 幂等：已打过补丁则直接退出 0。
const file = process.env.SITE_FILE || 'lib/db/SiteDataApi.js'
let source = fs.readFileSync(file, 'utf8')

if (source.includes('function unboxRecord(')) {
  console.log('already patched, skip')
  process.exit(0)
}

// ── 替换 A：cleanRecordEntries（记录层）──
const oldA = `function cleanRecordEntries(record) {
  if (!record || typeof record !== 'object') return

  Object.values(record).forEach(entry => {
    const value = entry?.value || entry
    if (!value || typeof value !== 'object') return

    delete value.version
    delete value.created_by_table
    delete value.created_by_id
    delete value.last_edited_by_table
    delete value.last_edited_by_id
    delete value.space_id
    delete value.parent_table
    delete value.permissions
    delete value.alive
    delete value.role
    delete value.copied_from_pointer
    delete value.copied_from
  })
}`

const newA = `// recordMap 记录可能是单层 { value: record }，或双层 { value: { value: record } }
// （Notion API 变更后部分块双重嵌套）。逐层剥开 .value，直到拿到带 id 的记录本体。
function unboxRecord(entry) {
  let value = entry
  while (value && typeof value === 'object' && value.value && !value.id) {
    value = value.value
  }
  return value
}

function cleanRecordEntries(record) {
  if (!record || typeof record !== 'object') return

  Object.values(record).forEach(entry => {
    const value = unboxRecord(entry)
    if (!value || typeof value !== 'object') return

    // 双层包装上残留的兄弟字段（如 collection_view 的 spaceId），一并清掉
    if (entry && typeof entry === 'object' && entry !== value) {
      delete entry.spaceId
    }

    delete value.version
    delete value.created_by_table
    delete value.created_by_id
    delete value.last_edited_by_table
    delete value.last_edited_by_id
    delete value.space_id
    delete value.parent_table
    delete value.permissions
    delete value.alive
    delete value.role
    delete value.copied_from_pointer
    delete value.copied_from
    // 渲染层不读取的导航/溯源元数据与时间戳
    delete value.nav_parent_id
    delete value.nav_parent_table
    delete value.created_time
    delete value.last_edited_time
    delete value.file_ids
    delete value.template_pages
    delete value.migrated
  })
}`

if (!source.includes(oldA)) {
  console.error('cleanRecordEntries block not found, abort')
  process.exit(1)
}
source = source.replace(oldA, newA)

// ── 替换 B：cleanBlock（块循环）──
const oldB = `      delete pageBlock[i]?.value?.copied_from
      delete pageBlock[i]?.value?.permissions
      delete pageBlock[i]?.value?.alive
    }
  }
  return post
}`

const newB = `      delete pageBlock[i]?.value?.copied_from
      delete pageBlock[i]?.value?.permissions
      delete pageBlock[i]?.value?.alive
      // 渲染层不读取的导航/计数/溯源元数据与时间戳
      delete pageBlock[i]?.value?.nav_parent_id
      delete pageBlock[i]?.value?.nav_parent_table
      delete pageBlock[i]?.value?.ignore_block_count
      delete pageBlock[i]?.value?.file_ids
      delete pageBlock[i]?.value?.created_time
      delete pageBlock[i]?.value?.last_edited_time
    }
  }
  return post
}`

if (!source.includes(oldB)) {
  console.error('cleanBlock tail block not found, abort')
  process.exit(1)
}
source = source.replace(oldB, newB)

fs.writeFileSync(file, source)
console.log('hydration pruning applied')