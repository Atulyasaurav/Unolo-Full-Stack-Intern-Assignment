# Real-Time Location Tracking: Architecture Research

## 1. Technology Comparison

To determine the best architecture for Unolo's Field Force Tracker, I compared three standard approaches for real-time communication against our specific constraints (battery efficiency, flaky networks, and 10k+ users).

---

### A. HTTP Long Polling

The "traditional" approach where the client requests data, and the server holds the connection open until new data is available.

* **How it works:** The mobile app sends a request. The server waits. Once a location update is ready, it responds. The app immediately sends a new request.

* **Pros:** Universally supported; works easily through firewalls/proxies; easy to implement with existing REST API knowledge.

* **Cons:** High Overhead. Every location update requires a full HTTP handshake and headers, which drains battery significantly. At 10,000 users, holding thread-blocking connections consumes massive server memory.

* **Verdict:** Reject. It violates the "Battery" and "Scale" constraints.

---


### B. Server-Sent Events (SSE)

A standard HTTP standard that allows servers to push data to the client over a single long-lived connection. (Note: Uber used this for their initial "RAMEN" system).

* **How it works:** The client opens a connection, and the server streams data (text/event-stream).

* **Pros:** Native browser support; lighter than polling; simpler to implement than WebSockets.

* **Cons:** Unidirectional (Server $\to$ Client only). This is a critical failure point for "Field Force" apps. If an employee enters a tunnel, the server keeps "pushing" data but receives no feedback. We would need to build a separate "Ack" system over HTTP to confirm delivery, increasing complexity.

* **Verdict:** Reject. It fails the "Reliability on flaky networks" constraint because it lacks built-in bidirectional acknowledgment.

---

### C. WebSockets

A persistent, full-duplex communication channel over a single TCP connection.

* **How it works:** A handshake upgrades HTTP to a raw TCP socket. Both server and client can send data at any time.

* **Pros:** True low latency; bidirectional (allows for instant "Acks"); single connection reduces battery drain compared to polling.

* **Cons:** Requires maintaining stateful connections on the server (harder to scale than stateless HTTP); requires custom application-level logic to handle retries and queuing when the network drops.

* **Verdict:** Strong Contender. It solves the polling issues but requires significant engineering effort to make "reliable."
<p align="center">
  <img src="./pic/0337-short-long-polling-sse-websocket.jpeg" alt="Architecture Diagram" width="700"/>
  <br>
  <em>Figure 1: Real-time communication architecture</em>
</p>

---

## 2. Recommendation: The "Unolo" Hybrid Stack

I recommend a hybrid architecture: **MQTT over WebSockets** for the transport layer, paired with a **"Firewall" Logic Service** (Application Layer) and **H3 Indexing** (Visualization Layer).

This architecture mirrors Uber's mature stack but is optimized for a startup budget and timeline.

---

### A. The Core Protocol: MQTT (Transport Layer)

**Why:** We use MQTT instead of Uber's custom RAMEN/gRPC protocol.

* **Reliability (Constraint: Flaky Networks):** MQTT's `QoS 1` (Quality of Service) creates a "store-and-forward" mechanism. If a field employee enters a dead zone, the message is automatically queued on the device and resent when the signal returns.

* **Battery (Constraint: Conserve Power):** Its 2-byte header overhead is significantly smaller than HTTP/SSE, drastically reducing radio usage for 10,000 devices updating frequently.

* **Cost (Constraint: Limited Budget):** unlike managed services (e.g., Pusher, Ably) which charge per message, we can host an open-source Mosquitto broker on a standard $20/month cloud instance. This handles 10,000 users for a fixed, negligible cost.

* **Development Time (Constraint: Small Team):** We avoid the months of work required to build a custom protocol (like Uber's RAMEN). Mature, battle-tested libraries (like `MQTT.js`) exist for every platform, allowing us to implement a reliable push system in days.

---

### B. The "Firewall" Service (The Decision Engine)

To prevent our database from being flooded by 10,000 users, we recommend a **"Firewall" Microservice** sitting between the MQTT Broker and the Database. This answers the three critical questions from Uber's architecture:

#### 1. When to Push? (Noise Filtering):
* **Concept:** Similar to Uber's Fireball service, this layer decides if a location update is "worthy" of being saved.
* **Recommendation:** Implement a "Drift Filter." If a field employee is stationary, GPS often "drifts" 5-10 meters. The Firewall discards updates where `Distance(current, last) < 20m`. This reduces database write costs by ~40% and prevents "phantom movement".

#### 2. What to Push? (Enrichment):
* **Concept:** The mobile device should not waste battery calculating complex logic.
* **Recommendation:** The mobile app sends raw coordinates. The Firewall Service enriches this data (e.g., "User is inside Geofence A") before saving it, shifting the computational load from the battery-constrained phone to the server.

#### 3. How to Push? (Routing):
* **Concept:** Determining the delivery method based on urgency.
* **Recommendation:** The Firewall routes data to two destinations: Redis (for the live dashboard) and PostGIS (for historical logging), ensuring the live map is decoupled from heavy database writes.


<p align="center">
  <img src="./pic/what-when-how.png" alt="Architecture Diagram" width="700"/>
  <br>
  <em>Figure 1: Real-time communication architecture</em>
</p>

---

### C. Visualization Strategy: Uber H3

**Why:** Rendering 10,000 individual markers will crash the manager's browser, leading to a poor UX.

* **Recommendation:** We use H3 (Uber's Hexagonal Hierarchical Spatial Index) to bucket user locations.

* **Benefit 1 (Scale):** Instead of querying 10,000 points, the dashboard queries "Hexagons" (Level 9 or 10). The map renders generic hexagons showing user density (e.g., "5 Users Here") and only renders individual dots when the manager zooms in.

* **Benefit 2 (Performance):** This guarantees a smooth 60fps experience on the dashboard regardless of whether we have 100 or 10,000 users, as the browser only renders a fixed number of polygon cells.
---

<p align="center">
  <img src="./pic/h3-1.avif" alt="HTTP Polling" width="25%"/>
  <img src="./pic/h3-2.avif" alt="HTTP Polling" width="25%"/>
  <img src="./pic/h3-3.avif" alt="HTTP Polling" width="25%"/>

</p>

---
**India:**.


<p align="center">
  <img src="./pic/h3-india.png" alt="Architecture Diagram" width="700"/>
  <br>
  <em>Figure 1: Real-time communication architecture</em>
</p>

---

# 3. Trade-offs
Every architectural choice requires sacrifice. By choosing MQTT + H3, we are explicitly prioritizing Reliability and Battery over Simplicity and Precision.

---
## A. What are we sacrificing?

### 1. Simplicity & Security (The "TLS" Burden)
* **The Trade-off:** We are sacrificing the "default security" of HTTPS.
* **Detail:** Unlike HTTPS, which is standard and auto-configured in most modern frameworks, MQTT is a raw TCP protocol. It lacks native encryption. To secure user data, our small team must manually configure TLS/SSL (Transport Layer Security) on both the Broker and the Mobile Client.
* **Impact:** This increases our "DevOps tax." Managing certificates for a binary protocol is significantly more complex than securing a standard REST API.

### 2. Geospatial Precision (The "H3" Compromise)
* **The Trade-off:** We are sacrificing Geographic Accuracy for Visualization Speed.
* **Detail:** H3 is an approximation, not a truth. As noted in geospatial research, converting complex polygons (like a specific building outline) into Hexagons is "messy and imprecise". H3 creates coverage gaps and jagged edges.
* **Impact:** We cannot use H3 for "Legal" geofencing (e.g., proving an employee was exactly inside a client's office). We can only use it for "Operational" heatmaps. We must retain the raw GPS data (Cold Storage) for accurate auditing, which increases storage complexity.
---

<p align="center">
  <img src="./pic/trade-off-a-2.png" alt="Architecture Diagram" width="700"/>
  <br>
  <em>Figure 2: sacrificing Geographic Accuracy for Visualization Speed</em>
</p>

---
### 3. Global Scalability (The "Clustering" Challenge)
* **The Trade-off:** We are sacrificing Ease of Scaling for Connection Efficiency.
* **Detail:** Scaling a stateless HTTP API is easy (just add more servers behind a Load Balancer). Scaling a stateful MQTT Broker is notoriously difficult.
* **Impact:** If Unolo expands internationally, synchronizing MQTT topics across regions (e.g., India $\leftrightarrow$ USA) is a hard distributed systems problem. A standard HTTP architecture would handle this global routing much more natively.
---
<p align="center">
  <img src="./pic/Gemini_Generated_Image_q72f09q72f09q72f.png" alt="Architecture Diagram" width="700"/>
  <br>
  <em>Figure 2: sacrificing Ease of Scaling for Connection Efficiency</em>
</p>


---
## B. What would make me reconsider?

I would abandon MQTT and switch to CoAP (Constrained Application Protocol) or HTTP/3 if:

1. **Latency was Critical:** If we needed "Real-Time Trading" speed. MQTT has slower send cycles compared to CoAP due to its reliable TCP handshake. If we needed sub-millisecond UDP speeds, MQTT is too slow.
2. **Resource Discovery was Key:** If our devices needed to dynamically "find" each other without a central server. CoAP has reliable resource discovery built-in; MQTT relies on flexible (but chaotic) topic subscriptions.
---
## C. At what scale does this break?

### 1. The "Single Broker" Bottleneck (~50k - 100k Users)
* **The Breaking Point:** Our recommendation relies on a single open-source Broker (Mosquitto/VerneMQ) to keep costs low.
* **The Failure:** Around 50k-100k concurrent connections, a single node will hit I/O limits. Unlike HTTP, you cannot simply "spin up another node" without setting up complex clustering and state synchronization.

### 2. The "Firewall" Saturation
* **The Breaking Point:** If the "Drift Filter" logic becomes too complex (e.g., checking 10,000 polygons per second).
* **The Failure:** The "Firewall" microservice will become a bottleneck, causing message queues to back up and delaying the live dashboard by minutes.

---

<p align="center">
  <img src="./pic/trade-off-c.png" alt="Architecture Diagram" width="700"/>
  <br>
  <em>Figure 3: Firewall</em>
</p>

---

# High-Level Implementation

## 4. Implementation Overview

### Note on Practical Experience

To be completely transparent, while I have researched the architectural benefits of MQTT and H3, I have not personally built a system handling 10,000 concurrent connections or configured a production MQTT broker from scratch.

The outline below represents my "best effort" architectural understanding based on system design principles and the Uber case study, but I would need time to prototype the specific infrastructure configuration to guarantee its stability.

### A. Architecture Diagram (The Flow)

To visualize how the system works without getting lost in code, here is the flow of data from the field to the dashboard:

---

<p align="center">
  <img src="./pic/diagram-export-1-28-2026-9_41_10-PM.png" alt="Architecture Diagram" width="700"/>
  <br>
  <em>Architecture Diagram</em>
</p>

---


# Personal Reflection

Honestly, this research assignment was an incredible learning experience! At first glance, I thought it would be straightforward—just compare some technologies and pick one, right? Wrong. As I dove deeper, I realized the complexity and the beautiful trade-offs involved in real-world system design.

It wasn't easy, but it definitely wasn't impossible either. I had to combine knowledge from databases, networking, mobile development, infrastructure, and even game theory (okay, maybe not game theory, but it felt like it sometimes! 😄). This exercise forced me to think beyond "what's the best technology" to "what's the best technology for this specific problem."

I'll admit there might be some gaps in my understanding—this isn't my 10th year of building distributed systems—but I tried my best to keep the analysis grounded, practical, and understandable. I wanted to write something that a fellow engineer could read and actually use to make a decision, not just an academic paper.

What started as "oh, this looks easy" quickly turned into hours of research, watching system design videos, reading protocol specifications, and genuinely asking myself: "If I were building this tomorrow with $10,000 budget and 2 developers, what would I actually do?"

Thank you for this assignment—it pushed me to think like an engineer solving real problems, not just a student answering exam questions. I genuinely enjoyed the journey, and I hope my analysis reflects that. 🚀

---

## References

1. **Uber System Design**  
   https://www.youtube.com/watch?v=gHIs0Mdow8M

2. **Uber's Hexagonal Hierarchical Spatial Index (H3)**  
   https://www.uber.com/en-IN/blog/h3/

3. **Message Queue Telemetry Transport Protocol (MQTT) - GeeksforGeeks**  
   https://www.geeksforgeeks.org/computer-networks/introduction-of-message-queue-telemetry-transport-protocol-mqtt/

4. **How Uber Shows Millions of Drivers Locations In Realtime | EP: 4 Behind The Screen**  
   https://sushantdhiman.substack.com/p/how-uber-shows-millions-of-drivers

5. **Android Service - MQTT (HiveMQ)**  
   https://www.hivemq.com/blog/mqtt-client-library-enyclopedia-paho-android-service/

6. **CocoaMQTT - MQTT v3.1.1 and v5.0 client library for iOS/macOS/tvOS**  
   https://github.com/emqx/CocoaMQTT

---

**Author:** Atulya Saurav Abhisanchit
**Date:** January 28, 2026  
**Assignment:** Unolo Full Stack Intern - Research Assignment