from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas
from ..db import get_db
from ..services.execution import execute_scenario
from .cases import get_case_or_404
from .environments import get_environment_or_404

router = APIRouter(tags=["scenarios"])


SCENARIO_LOAD_OPTIONS = (
    selectinload(models.ApiScenario.default_environment),
    selectinload(models.ApiScenario.steps)
    .selectinload(models.ApiScenarioStep.case)
    .selectinload(models.ApiTestCase.assertions),
    selectinload(models.ApiScenario.steps)
    .selectinload(models.ApiScenarioStep.case)
    .selectinload(models.ApiTestCase.extractions),
    selectinload(models.ApiScenario.steps)
    .selectinload(models.ApiScenarioStep.case)
    .selectinload(models.ApiTestCase.default_environment),
)

SCENARIO_EXECUTION_LOAD_OPTIONS = (
    selectinload(models.ScenarioExecution.scenario),
    selectinload(models.ScenarioExecution.environment),
)


def get_scenario_or_404(session: Session, scenario_id: int) -> models.ApiScenario:
    scenario = session.scalar(
        select(models.ApiScenario).options(*SCENARIO_LOAD_OPTIONS).where(models.ApiScenario.id == scenario_id)
    )
    if scenario is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="API scenario not found.")
    return scenario


def get_scenario_execution_or_404(session: Session, execution_id: int) -> models.ScenarioExecution:
    execution = session.scalar(
        select(models.ScenarioExecution)
        .options(*SCENARIO_EXECUTION_LOAD_OPTIONS)
        .where(models.ScenarioExecution.id == execution_id)
    )
    if execution is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scenario execution record not found.")
    return execution


def apply_scenario_payload(
    session: Session,
    scenario: models.ApiScenario,
    payload: schemas.ApiScenarioCreate | schemas.ApiScenarioUpdate,
) -> None:
    if not payload.steps:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Scenario must contain at least one step.")

    if payload.default_environment_id is not None:
        get_environment_or_404(session, payload.default_environment_id)

    scenario.name = payload.name.strip()
    scenario.description = payload.description.strip() if payload.description else None
    scenario.default_environment_id = payload.default_environment_id
    scenario.steps.clear()

    for index, item in enumerate(payload.steps):
        case = get_case_or_404(session, item.case_id)
        name = item.name.strip() or case.name
        scenario.steps.append(
            models.ApiScenarioStep(
                order_index=index,
                case_id=case.id,
                name=name,
                enabled=item.enabled,
                source_type="case",
                config=item.config,
            )
        )


@router.get("/scenarios", response_model=list[schemas.ApiScenarioSummary])
def list_scenarios(session: Session = Depends(get_db)) -> list[models.ApiScenario]:
    return list(
        session.scalars(
            select(models.ApiScenario)
            .options(selectinload(models.ApiScenario.default_environment), selectinload(models.ApiScenario.steps))
            .order_by(models.ApiScenario.updated_at.desc())
        )
    )


@router.post("/scenarios", response_model=schemas.ApiScenarioRead, status_code=status.HTTP_201_CREATED)
def create_scenario(payload: schemas.ApiScenarioCreate, session: Session = Depends(get_db)) -> models.ApiScenario:
    scenario = models.ApiScenario(name=payload.name.strip())
    apply_scenario_payload(session, scenario, payload)
    session.add(scenario)
    session.commit()
    session.refresh(scenario)
    return get_scenario_or_404(session, scenario.id)


@router.get("/scenarios/{scenario_id}", response_model=schemas.ApiScenarioRead)
def get_scenario(scenario_id: int, session: Session = Depends(get_db)) -> models.ApiScenario:
    return get_scenario_or_404(session, scenario_id)


@router.put("/scenarios/{scenario_id}", response_model=schemas.ApiScenarioRead)
def update_scenario(
    scenario_id: int,
    payload: schemas.ApiScenarioUpdate,
    session: Session = Depends(get_db),
) -> models.ApiScenario:
    scenario = get_scenario_or_404(session, scenario_id)
    apply_scenario_payload(session, scenario, payload)
    session.commit()
    session.refresh(scenario)
    return get_scenario_or_404(session, scenario.id)


@router.post("/scenarios/{scenario_id}/duplicate", response_model=schemas.ApiScenarioRead, status_code=status.HTTP_201_CREATED)
def duplicate_scenario(scenario_id: int, session: Session = Depends(get_db)) -> models.ApiScenario:
    source = get_scenario_or_404(session, scenario_id)
    duplicated = models.ApiScenario(
        name=f"{source.name} Copy",
        description=source.description,
        default_environment_id=source.default_environment_id,
        steps=[
            models.ApiScenarioStep(
                order_index=step.order_index,
                case_id=step.case_id,
                name=step.name,
                enabled=step.enabled,
                source_type=step.source_type,
                config=step.config,
            )
            for step in source.steps
        ],
    )
    session.add(duplicated)
    session.commit()
    session.refresh(duplicated)
    return get_scenario_or_404(session, duplicated.id)


@router.delete("/scenarios/{scenario_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_scenario(scenario_id: int, session: Session = Depends(get_db)) -> None:
    scenario = get_scenario_or_404(session, scenario_id)
    session.delete(scenario)
    session.commit()


@router.post("/scenarios/{scenario_id}/execute", response_model=schemas.ScenarioExecutionRead)
async def trigger_scenario_execution(
    scenario_id: int,
    payload: schemas.ExecutionTrigger,
    session: Session = Depends(get_db),
) -> models.ScenarioExecution:
    scenario = get_scenario_or_404(session, scenario_id)
    environment = None
    if payload.environment_id is not None:
        environment = get_environment_or_404(session, payload.environment_id)
    elif scenario.default_environment_id is not None:
        environment = get_environment_or_404(session, scenario.default_environment_id)

    execution = await execute_scenario(session, scenario, environment)
    return get_scenario_execution_or_404(session, execution.id)


@router.get("/scenario-executions", response_model=list[schemas.ScenarioExecutionSummary])
def list_scenario_executions(session: Session = Depends(get_db)) -> list[models.ScenarioExecution]:
    return list(
        session.scalars(
            select(models.ScenarioExecution)
            .options(*SCENARIO_EXECUTION_LOAD_OPTIONS)
            .order_by(models.ScenarioExecution.created_at.desc())
        )
    )


@router.get("/scenario-executions/{execution_id}", response_model=schemas.ScenarioExecutionRead)
def get_scenario_execution(execution_id: int, session: Session = Depends(get_db)) -> models.ScenarioExecution:
    return get_scenario_execution_or_404(session, execution_id)
