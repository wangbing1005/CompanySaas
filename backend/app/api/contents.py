"""内容前台：已发布的新闻 / 案例 / 资料浏览。"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models import Content, ContentType, PublishStatus
from app.schemas.schemas import ContentOut

router = APIRouter(prefix="/api/contents", tags=["内容前台"])


@router.get("", response_model=list[ContentOut])
def list_contents(
    type: ContentType | None = Query(default=None),
    category: str | None = Query(default=None),
    keyword: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    q = db.query(Content).filter(Content.publish_status == PublishStatus.PUBLISHED)
    if type is not None:
        q = q.filter(Content.type == type)
    if category:
        q = q.filter(Content.category == category)
    if keyword:
        q = q.filter(Content.title.like(f"%{keyword}%"))
    return q.order_by(Content.created_at.desc()).all()


@router.get("/{content_id}", response_model=ContentOut)
def content_detail(content_id: int, db: Session = Depends(get_db)):
    content = db.get(Content, content_id)
    if content is None or content.publish_status != PublishStatus.PUBLISHED:
        raise HTTPException(status_code=404, detail="内容不存在")
    return content
