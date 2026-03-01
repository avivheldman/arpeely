from collections.abc import AsyncGenerator

from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_google_genai import ChatGoogleGenerativeAI

from app.config import get_settings

SYSTEM_PROMPT = (
    "You are a concise summarizer. Given web page content, produce a clear, "
    "well-structured summary that highlights the key points. "
    "Keep the summary under 300 words. Use plain language."
)

USER_TEMPLATE = "Page title: {title}\nURL: {url}\n\nContent:\n{content}"


def _build_chain():
    settings = get_settings()
    prompt = ChatPromptTemplate.from_messages([
        ("system", SYSTEM_PROMPT),
        ("human", USER_TEMPLATE),
    ])
    model = ChatGoogleGenerativeAI(
        model=settings.model_name,
        google_api_key=settings.google_api_key,
        max_output_tokens=settings.max_output_tokens,
    )
    return prompt | model | StrOutputParser()


def _prepare_content(content: str) -> tuple[str, bool]:
    settings = get_settings()
    truncated = len(content) > settings.max_content_length
    if truncated:
        content = content[: settings.max_content_length]
    return content, truncated


async def summarize(url: str, title: str, content: str) -> dict:
    settings = get_settings()
    content, truncated = _prepare_content(content)

    chain = _build_chain()
    summary = await chain.ainvoke({
        "url": url,
        "title": title,
        "content": content,
    })

    return {
        "summary": summary,
        "model": settings.model_name,
        "truncated": truncated,
    }


async def summarize_stream(
    url: str, title: str, content: str
) -> AsyncGenerator[dict, None]:
    """Yields token chunks as they arrive, then a final metadata event."""
    settings = get_settings()
    content, truncated = _prepare_content(content)

    chain = _build_chain()
    async for chunk in chain.astream({
        "url": url,
        "title": title,
        "content": content,
    }):
        yield {"chunk": chunk}

    yield {"done": True, "model": settings.model_name, "truncated": truncated}
