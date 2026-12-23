from functools import lru_cache
from langgraph.graph import StateGraph, START, END

from app.agents.state import ScreeningState
from app.agents.nodes import (
    validate_context_node,
    skills_matching_node,
    experience_analysis_node,
    education_analysis_node,
    synthesis_node,
)


@lru_cache
def get_screening_graph():
    """Build and compile the HireWise AI LangGraph screening workflow."""
    builder = StateGraph(ScreeningState)

    builder.add_node("validate_context", validate_context_node)
    builder.add_node("skills_matching", skills_matching_node)
    builder.add_node("experience_analysis", experience_analysis_node)
    builder.add_node("education_analysis", education_analysis_node)
    builder.add_node("synthesis", synthesis_node)

    # Fan-out from validate_context to 3 parallel evaluation nodes
    builder.add_edge(START, "validate_context")
    builder.add_edge("validate_context", "skills_matching")
    builder.add_edge("validate_context", "experience_analysis")
    builder.add_edge("validate_context", "education_analysis")

    # Fan-in to synthesis
    builder.add_edge("skills_matching", "synthesis")
    builder.add_edge("experience_analysis", "synthesis")
    builder.add_edge("education_analysis", "synthesis")
    builder.add_edge("synthesis", END)

    return builder.compile()
