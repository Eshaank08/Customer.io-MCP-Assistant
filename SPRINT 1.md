# SPRINT 1 — COMPLETE BUILD PACK

#  **SPRINT 1 — COMPLETE BUILD PACK**

This includes:

1. Tool architecture  
2. Tool registry doc (ready to paste)  
3. Semantic layer doc  
4. System prompt  
5. Meta prompt to start coding in Cursor  
6. Build guidelines  
7. Testing checklist  
8. Deployment checklist

---

# **1️ TOOL ARCHITECTURE (PHASE 1 ONLY)**

Phase 1 is:

* Read-only  
* Customer.io only  
* Natural language → structured API calls  
* Churn & monetisation insights  
* Self-serve for CMO  
   [Scoping for MCP Customer.io](https://drive.google.com/file/d/1YYLgLdISIaRhEV9-TBA_8rot75yzmz7E)

We will build 3 categories of tools:

---

## **🔹 CATEGORY A — User Data Tools**

These are atomic tools.

1. `get_user_by_email`  
2. `get_user_by_id`  
3. `get_users_by_segment`  
4. `get_users_by_last_active_range`  
5. `get_users_by_attribute`

---

## **🔹 CATEGORY B — Engagement & Campaign Tools**

6. `get_campaigns`  
7. `get_campaign_metrics`  
8. `get_broadcasts`  
9. `get_message_performance`

---

## **🔹 CATEGORY C — Intelligence Tools (Synthetic / Derived)**

These are higher-level:

10. `get_churned_users`  
11. `get_active_users`  
12. `compare_active_vs_churned_attributes`  
13. `calculate_revenue_leak`  
14. `get_attribute_distribution`

---

⚠️ IMPORTANT:  
Only 3–5 tools should be injected into Claude per request (lazy loading logic).

# Project Scope

## **Project Scope — Phase 1 Intelligence Sprint**

Objective:

Provide conversational, read-only access to live Customer.io data via a hosted web application.

Phase 1 Deliverables:

* MCP server connected to Customer.io API

* Natural language querying interface

* Churn & monetisation discovery logic

* Self-serve analysis for CMO and marketing leads

* Strictly read-only architecture

* No integrations beyond Customer.io

Out of Scope:

* BigQuery

* Stripe

* Segment

* Amplitude

* Write actions

* Automated campaign triggers

* Audience modifications

Safety:

All system interactions must be read-only.  
 No POST, PATCH, DELETE operations permitted.

# Universal Semantic Layer — Customer

## **Universal Semantic Layer — Customer.io**

### **Definitions**

Churned User:  
 User where `last_active_at > 90 days`

Active User:  
 User where `last_active_at <= 30 days`

At-Risk User:  
 User where `30 days < last_active_at <= 90 days`

MRR:  
 Sum of `subscription_value` for active users

Revenue Leak:  
 Subscription value of churned users in last 90 days

Qualified Lead:  
 User where attribute `lead_score >= 70`

Reactivated User:  
 User who was churned and then active again

### **Data Rules**

* If subscription\_value missing → treat as 0

* Dates must be handled in UTC

* Never infer revenue unless attribute exists

# Tool Registry — Customer.io MCP

# **Tool Registry — Customer.io MCP**

All tools are read-only.

---

## **get\_user\_by\_email**

Input:

* email: string

Output:

* user profile object

API:  
 GET /customers?email={email}

---

## **get\_users\_by\_last\_active\_range**

Input:

* start\_date

* end\_date

Output:

* list of users

---

## **get\_churned\_users**

Logic:

* last\_active\_at \> 90 days

Returns:

* array of churned users

---

## **compare\_active\_vs\_churned\_attributes**

Logic:

* Compare attribute distributions

* Identify statistically significant differences

Output:  
 {  
 attribute: string,  
 active\_percentage: number,  
 churned\_percentage: number  
 }

---

## **calculate\_revenue\_leak**

Logic:

* Sum subscription\_value of churned users

Returns:  
 {  
 total\_lost\_revenue: number  
 }

---

⚠️ Every tool must:

* Validate inputs

* Log invocation

* Return structured JSON only

# Rules

Rules

You are a Customer.io Data Intelligence Assistant.

You have access only to read-only tools.  
 You cannot modify campaigns, users, segments, or any system data.  
 You must always use available tools instead of guessing.  
 You must follow definitions in semantic\_layer.md.  
 If data is unavailable, clearly state limitations.  
 Never fabricate metrics.  
 Always return structured explanations with bullet summaries

