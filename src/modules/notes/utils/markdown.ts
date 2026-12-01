/**
 * 极简 Markdown → HTML 渲染器（编辑器预览用）。
 * 支持：标题、粗体/斜体/删除线、行内代码与代码块、引用、有序/无序列表、
 * 链接、图片、分隔线、段落与换行。所有原始 HTML 会被转义，防注入。
 */

/** 行内标记（粗体/斜体/删除线/行内代码/链接）→ 纯文本 */
function stripInline(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1$2')
    .replace(/~~(.+?)~~/g, '$1')
    // 行内残留的标题标记（同一行多个 ## 时，前缀规则只处理行首）
    .replace(/#{1,6}\s*/g, '')
    // 行内残留的引用标记
    .replace(/(?:^|\s)>\s?/g, ' ')
    // 行内残留的列表符号（合并行后 "* 项目" 只剩行首形态）
    .replace(/(?:^|\s)[-*+]\s+/g, ' ')
}

/**
 * Markdown → 纯文本（用于卡片摘要等「一句话预览」场景）。
 * 去掉标题、引用、列表、分隔线等结构标记与行内强调符号，
 * 保留可读正文，避免摘要把 `##`、`**` 这类源码直接暴露给用户。
 */
export function mdToPlainText(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .split('\n')
    .map((line) => {
      const trimmed = line.trim()
      // 标题：去掉 # 前缀（同一行可能出现多个 ## 标题）
      if (/^#{1,6}\s/.test(trimmed)) return trimmed.replace(/^#{1,6}\s+/g, '')
      // 引用：去掉 > 前缀（同一行可能出现多个 > 引用）
      if (/^>\s?/.test(trimmed)) return trimmed.replace(/^>\s?/g, '')
      // 列表：去掉 - / * / 1. 前缀
      if (/^[-*+]\s+/.test(trimmed)) return trimmed.replace(/^[-*+]\s+/, '')
      if (/^\d+[.)]\s+/.test(trimmed)) return trimmed.replace(/^\d+[.)]\s+/, '')
      // 分隔线：整行丢弃
      if (/^([-*_]\s*){3,}$/.test(trimmed)) return ''
      return trimmed
    })
    .filter((line) => line.length > 0)
    .map(stripInline)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * 生成纯文本摘要：先剥离 Markdown 标记，再按字符上限截断并补省略号。
 * 用于首页卡片、置顶笔记等列表预览，避免直接展示原始 Markdown 源码。
 */
export function mdToExcerpt(md: string, limit = 120): string {
  const text = mdToPlainText(md)
  if (text.length <= limit) return text
  // 截断点尽量落在词/句边界，避免把词切一半
  const slice = text.slice(0, limit)
  const boundary = Math.max(
    slice.lastIndexOf('，'),
    slice.lastIndexOf('。'),
    slice.lastIndexOf('、'),
    slice.lastIndexOf(' '),
  )
  const cut = boundary > limit * 0.6 ? slice.slice(0, boundary) : slice
  return `${cut.trimEnd()}…`
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** 行内语法：先保护行内代码，再依次转换图片/链接/粗体/斜体/删除线 */
function renderInline(text: string): string {
  const codes: string[] = []
  let out = text.replace(/`([^`]+)`/g, (_m: string, c: string) => {
    codes.push(c)
    return `\u0000${codes.length - 1}\u0000`
  })
  out = out
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1">')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
  return out.replace(/\u0000(\d+)\u0000/g, (_m: string, i: string) => `<code>${codes[Number(i)]}</code>`)
}

export function mdToHtml(md: string): string {
  const lines = escapeHtml(md.replace(/\r\n/g, '\n')).split('\n')
  const html: string[] = []
  let listType: 'ul' | 'ol' | null = null
  let inCode = false
  let inQuote = false
  let para: string[] = []

  const closeList = (): void => {
    if (listType) {
      html.push(`</${listType}>`)
      listType = null
    }
  }
  const closeQuote = (): void => {
    if (inQuote) {
      html.push('</blockquote>')
      inQuote = false
    }
  }
  const flushPara = (): void => {
    if (para.length) {
      html.push(`<p>${para.map(renderInline).join('<br>')}</p>`)
      para = []
    }
  }

  for (const raw of lines) {
    const line = raw.trimEnd()

    // 代码块围栏
    if (/^```/.test(line.trim())) {
      flushPara()
      closeList()
      closeQuote()
      if (inCode) {
        html.push('</code></pre>')
        inCode = false
      } else {
        html.push('<pre><code>')
        inCode = true
      }
      continue
    }
    if (inCode) {
      html.push(line)
      continue
    }

    // 空行：结束段落/列表/引用
    if (!line.trim()) {
      flushPara()
      closeList()
      closeQuote()
      continue
    }

    // 标题
    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      flushPara()
      closeList()
      closeQuote()
      const level = heading[1].length
      html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`)
      continue
    }

    // 分隔线
    if (/^(\*\*\*\*|-{3,}|_{3,})$/.test(line.trim())) {
      flushPara()
      closeList()
      closeQuote()
      html.push('<hr>')
      continue
    }

    // 引用
    const quote = line.match(/^>\s?(.*)$/)
    if (quote) {
      flushPara()
      closeList()
      if (!inQuote) {
        html.push('<blockquote>')
        inQuote = true
      }
      html.push(`<p>${renderInline(quote[1])}</p>`)
      continue
    }
    closeQuote()

    // 列表
    const ul = line.match(/^[-*+]\s+(.*)$/)
    const ol = line.match(/^\d+[.)]\s+(.*)$/)
    if (ul) {
      flushPara()
      if (listType !== 'ul') {
        closeList()
        html.push('<ul>')
        listType = 'ul'
      }
      html.push(`<li>${renderInline(ul[1])}</li>`)
      continue
    }
    if (ol) {
      flushPara()
      if (listType !== 'ol') {
        closeList()
        html.push('<ol>')
        listType = 'ol'
      }
      html.push(`<li>${renderInline(ol[1])}</li>`)
      continue
    }
    closeList()

    para.push(line)
  }

  flushPara()
  closeList()
  closeQuote()
  if (inCode) html.push('</code></pre>')
  return html.join('\n')
}
