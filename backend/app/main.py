from fastapi import FastAPI

app = FastAPI(
    title="Lingo API",
    description="REST API for the Lingo language-learning platform.",
    version="0.1.0",
)


@app.get("/health", tags=["health"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}