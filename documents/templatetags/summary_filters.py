
import re
import markdown
import bleach

from django import template
from django.utils.safestring import mark_safe

register = template.Library()


@register.filter
def render_summary(value):
    if not value:
        return ""

    text = str(value).strip()

    # Remove escaped Markdown characters
    text = re.sub(
        r'\\([\\`*_{}\[\]()#+\-.!>])',
        r'\1',
        text
    )

    # Remove backslashes used at the end of lines
    text = re.sub(r'(?m)\\[ \t]*$', '\n\n', text)

    # Convert Markdown into HTML
    rendered = markdown.markdown(
        text,
        extensions=["fenced_code", "tables"]
    )

    # Sanitize generated HTML safely
    cleaned = bleach.clean(
        rendered,
        tags={
            "p", "strong", "em", "b", "i",
            "code", "pre", "ul", "ol", "li",
            "h1", "h2", "h3", "h4",
            "blockquote", "br", "hr",
            "table", "thead", "tbody",
            "tr", "th", "td", "a"
        },
        attributes={
            "a": ["href", "title"]
        },
        protocols={"http", "https", "mailto"},
        strip=True
    )

    return mark_safe(cleaned)
