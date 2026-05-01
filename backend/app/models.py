from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
        nullable=False,
    )


class Environment(TimestampMixin, Base):
    __tablename__ = "environments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    base_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    variables: Mapped[list["EnvironmentVariable"]] = relationship(
        back_populates="environment",
        cascade="all, delete-orphan",
        order_by="EnvironmentVariable.id",
    )


class EnvironmentVariable(Base):
    __tablename__ = "environment_variables"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    environment_id: Mapped[int] = mapped_column(ForeignKey("environments.id", ondelete="CASCADE"), nullable=False)
    key: Mapped[str] = mapped_column(String(100), nullable=False)
    value: Mapped[str] = mapped_column(String(1000), nullable=False, default="")

    environment: Mapped[Environment] = relationship(back_populates="variables")


class ApiTestCase(TimestampMixin, Base):
    __tablename__ = "api_test_cases"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    method: Mapped[str] = mapped_column(String(20), nullable=False)
    url: Mapped[str] = mapped_column(String(1000), nullable=False)
    body_mode: Mapped[str] = mapped_column(String(20), nullable=False, default="none")
    body_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    query_params: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    headers: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    default_environment_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("environments.id", ondelete="SET NULL"),
        nullable=True,
    )

    default_environment: Mapped[Optional[Environment]] = relationship()
    assertions: Mapped[list["AssertionRule"]] = relationship(
        back_populates="case",
        cascade="all, delete-orphan",
        order_by="AssertionRule.order_index",
    )
    extractions: Mapped[list["ExtractionRule"]] = relationship(
        back_populates="case",
        cascade="all, delete-orphan",
        order_by="ExtractionRule.order_index",
    )


class AssertionRule(Base):
    __tablename__ = "assertion_rules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    case_id: Mapped[int] = mapped_column(ForeignKey("api_test_cases.id", ondelete="CASCADE"), nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    type: Mapped[str] = mapped_column(String(50), nullable=False)
    operator: Mapped[str] = mapped_column(String(30), nullable=False)
    expression: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    expected: Mapped[str] = mapped_column(String(2000), nullable=False)

    case: Mapped[ApiTestCase] = relationship(back_populates="assertions")


class ExtractionRule(Base):
    __tablename__ = "extraction_rules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    case_id: Mapped[int] = mapped_column(ForeignKey("api_test_cases.id", ondelete="CASCADE"), nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    source: Mapped[str] = mapped_column(String(50), nullable=False)
    expression: Mapped[str] = mapped_column(String(500), nullable=False)
    variable_name: Mapped[str] = mapped_column(String(100), nullable=False)

    case: Mapped[ApiTestCase] = relationship(back_populates="extractions")


class Execution(Base):
    __tablename__ = "executions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    case_id: Mapped[int] = mapped_column(ForeignKey("api_test_cases.id", ondelete="CASCADE"), nullable=False)
    environment_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("environments.id", ondelete="SET NULL"),
        nullable=True,
    )
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    duration_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    request_snapshot: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    response_status: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    response_headers: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    response_body: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    response_content_type: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    assertion_results: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    extracted_values: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    case: Mapped[ApiTestCase] = relationship()
    environment: Mapped[Optional[Environment]] = relationship()


class ApiScenario(TimestampMixin, Base):
    __tablename__ = "api_scenarios"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    default_environment_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("environments.id", ondelete="SET NULL"),
        nullable=True,
    )
    last_run_status: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    last_run_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_duration_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    default_environment: Mapped[Optional[Environment]] = relationship()
    steps: Mapped[list["ApiScenarioStep"]] = relationship(
        back_populates="scenario",
        cascade="all, delete-orphan",
        order_by="ApiScenarioStep.order_index",
    )

    @property
    def step_count(self) -> int:
        return len(self.steps)


class ApiScenarioStep(Base):
    __tablename__ = "api_scenario_steps"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    scenario_id: Mapped[int] = mapped_column(ForeignKey("api_scenarios.id", ondelete="CASCADE"), nullable=False)
    case_id: Mapped[Optional[int]] = mapped_column(ForeignKey("api_test_cases.id", ondelete="SET NULL"), nullable=True)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    source_type: Mapped[str] = mapped_column(String(30), nullable=False, default="case")
    config: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)

    scenario: Mapped[ApiScenario] = relationship(back_populates="steps")
    case: Mapped[Optional[ApiTestCase]] = relationship()


class ScenarioExecution(Base):
    __tablename__ = "scenario_executions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    scenario_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("api_scenarios.id", ondelete="SET NULL"),
        nullable=True,
    )
    scenario_name: Mapped[str] = mapped_column(String(200), nullable=False)
    environment_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("environments.id", ondelete="SET NULL"),
        nullable=True,
    )
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    duration_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    total_steps: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    passed_steps: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    failed_steps: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error_steps: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    skipped_steps: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    step_results: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    scenario: Mapped[Optional[ApiScenario]] = relationship()
    environment: Mapped[Optional[Environment]] = relationship()
