from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas
from ..db import get_db

router = APIRouter(prefix="/cases", tags=["cases"])


CASE_LOAD_OPTIONS = (
    selectinload(models.ApiTestCase.assertions),
    selectinload(models.ApiTestCase.extractions),
    selectinload(models.ApiTestCase.default_environment),
)


def get_case_or_404(session: Session, case_id: int) -> models.ApiTestCase:
    case = session.scalar(select(models.ApiTestCase).options(*CASE_LOAD_OPTIONS).where(models.ApiTestCase.id == case_id))
    if case is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="API test case not found.")
    return case


def apply_case_payload(case: models.ApiTestCase, payload: schemas.ApiTestCaseCreate | schemas.ApiTestCaseUpdate) -> None:
    case.name = payload.name.strip()
    case.description = payload.description
    case.method = payload.method.upper()
    case.url = payload.url.strip()
    case.body_mode = payload.body_mode
    case.body_text = payload.body_text
    case.query_params = [item.model_dump() for item in payload.query_params]
    case.headers = [item.model_dump() for item in payload.headers]
    case.default_environment_id = payload.default_environment_id

    case.assertions.clear()
    case.assertions.extend(
        models.AssertionRule(
            order_index=index,
            name=item.name.strip(),
            type=item.type,
            operator=item.operator,
            expression=item.expression,
            expected=item.expected,
        )
        for index, item in enumerate(payload.assertions)
        if item.name.strip()
    )

    case.extractions.clear()
    case.extractions.extend(
        models.ExtractionRule(
            order_index=index,
            name=item.name.strip(),
            source=item.source,
            expression=item.expression,
            variable_name=item.variable_name.strip(),
        )
        for index, item in enumerate(payload.extractions)
        if item.name.strip() and item.variable_name.strip()
    )


@router.get("", response_model=list[schemas.ApiTestCaseSummary])
def list_cases(session: Session = Depends(get_db)) -> list[models.ApiTestCase]:
    return list(
        session.scalars(
            select(models.ApiTestCase)
            .options(selectinload(models.ApiTestCase.default_environment))
            .order_by(models.ApiTestCase.updated_at.desc())
        )
    )


@router.post("", response_model=schemas.ApiTestCaseRead, status_code=status.HTTP_201_CREATED)
def create_case(payload: schemas.ApiTestCaseCreate, session: Session = Depends(get_db)) -> models.ApiTestCase:
    case = models.ApiTestCase(name=payload.name.strip(), method=payload.method.upper(), url=payload.url.strip())
    apply_case_payload(case, payload)
    session.add(case)
    session.commit()
    session.refresh(case)
    return get_case_or_404(session, case.id)


@router.get("/{case_id}", response_model=schemas.ApiTestCaseRead)
def get_case(case_id: int, session: Session = Depends(get_db)) -> models.ApiTestCase:
    return get_case_or_404(session, case_id)


@router.put("/{case_id}", response_model=schemas.ApiTestCaseRead)
def update_case(
    case_id: int,
    payload: schemas.ApiTestCaseUpdate,
    session: Session = Depends(get_db),
) -> models.ApiTestCase:
    case = get_case_or_404(session, case_id)
    apply_case_payload(case, payload)
    session.commit()
    session.refresh(case)
    return get_case_or_404(session, case.id)


@router.post("/{case_id}/duplicate", response_model=schemas.ApiTestCaseRead, status_code=status.HTTP_201_CREATED)
def duplicate_case(case_id: int, session: Session = Depends(get_db)) -> models.ApiTestCase:
    source = get_case_or_404(session, case_id)
    duplicated = models.ApiTestCase(
        name=f"{source.name} Copy",
        description=source.description,
        method=source.method,
        url=source.url,
        body_mode=source.body_mode,
        body_text=source.body_text,
        query_params=source.query_params,
        headers=source.headers,
        default_environment_id=source.default_environment_id,
    )
    duplicated.assertions = [
        models.AssertionRule(
            order_index=item.order_index,
            name=item.name,
            type=item.type,
            operator=item.operator,
            expression=item.expression,
            expected=item.expected,
        )
        for item in source.assertions
    ]
    duplicated.extractions = [
        models.ExtractionRule(
            order_index=item.order_index,
            name=item.name,
            source=item.source,
            expression=item.expression,
            variable_name=item.variable_name,
        )
        for item in source.extractions
    ]
    session.add(duplicated)
    session.commit()
    session.refresh(duplicated)
    return get_case_or_404(session, duplicated.id)


@router.delete("/{case_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_case(case_id: int, session: Session = Depends(get_db)) -> None:
    case = get_case_or_404(session, case_id)
    session.delete(case)
    session.commit()
