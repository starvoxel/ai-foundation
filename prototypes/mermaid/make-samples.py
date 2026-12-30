# Writes samples.md: invented, generic diagrams that stress box titles.
S = {}
def d(name, body, parts="Page Host Disk"):
    S[name] = "sequenceDiagram\n" + "".join(f"  participant {p}\n" for p in parts.split()) + body.strip("\n")

d("alt-else", """
  alt file exists
    Page->>Host: open it
    Host->>Disk: read bytes
  else file is missing
    Host-->>Page: not found
  end""")
d("opt", """
  Page->>Host: save
  opt backup is due
    Host->>Disk: copy old file
  end""")
d("loop", """
  loop every five minutes
    Page->>Host: autosave
    Host->>Disk: write
  end""")
d("break", """
  Page->>Host: open
  break lock is held
    Host-->>Page: refused
  end
  Host->>Disk: read""")
d("par", """
  par log the event
    Page->>Host: log
  and write the file
    Host->>Disk: write
  and refresh the screen
    Host-->>Page: progress
  end""")
d("critical", """
  critical take the lock
    Page->>Host: acquire
  option lock is stale
    Host-->>Page: ask to take over
  option disk is read-only
    Host-->>Page: fail
  end""")
d("three-level-nesting", """
  loop every queued save
    alt model changed
      Page->>Host: encode
      opt file is large
        Host->>Disk: write in batches
      end
    else nothing changed
      Host-->>Page: skipped
    end
  end""")
d("siblings", """
  opt first
    Page->>Host: one
  end
  opt second
    Host->>Disk: two
  end
  opt third
    Page->>Host: three
  end
  loop fourth
    Host->>Disk: four
  end""")
d("box-on-the-right", """
  Page->>Host: ask
  alt disk has room
    Host->>Disk: write
  else disk is full
    Disk-->>Host: error
  end""")
d("long-titles", """
  alt the file changed on disk since the last time the page read it
    Page->>Host: warn
  else the file is exactly as it was when the page last read it
    Host->>Disk: write
  end""")
d("long-title-narrow-box", """
  opt only when the person has asked for a manual save from the menu
    Page->>Page: mark it
  end""")
d("title-with-br", """
  alt save succeeded<br/>and backup rotated
    Page->>Host: done
  else save failed<br/>keep the old file
    Host->>Disk: restore
  end""")
d("untitled", """
  alt
    Page->>Host: one
  else
    Page->>Host: two
  end
  loop
    Host->>Disk: three
  end""")
d("two-parts", """
  alt yes
    Page->>Host: go
  else no
    Host-->>Page: stop
  end""", "Page Host")
d("six-parts", """
  User->>Page: click save
  alt online
    Page->>Host: save
    Host->>Disk: write
    loop each backup
      Disk->>Backup: copy
      Backup->>Log: record
    end
  else offline
    Page-->>User: try later
  end""", "User Page Host Disk Backup Log")
d("note-first", """
  alt first thing is a note
    Note over Page,Host: nothing is sent yet
    Page->>Host: now send
  else first thing is a self message
    Host->>Host: check
  end""")
d("self-message-first", """
  loop until done
    Page->>Page: count what is left
    Page->>Host: next batch
  end""")
d("long-messages", """
  alt the usual path
    Page->>Host: send every transaction in batches of five hundred rows
    Host->>Disk: write a temporary file, flush it, then rename it over the target
  else the other path
    Host-->>Page: a typed failure with a plain message and no file content
  end""")
d("autonumber-activation", """
  autonumber
  Page->>+Host: open
  alt found
    Host->>+Disk: read
    Disk-->>-Host: bytes
  else missing
    Host-->>Page: none
  end
  Host-->>-Page: done""")
d("rect-background", """
  rect rgba(128, 128, 128, 0.15)
    Page->>Host: inside a shaded area
    opt still works
      Host->>Disk: write
    end
  end""")
S["actors-and-grouped-parts"] = """sequenceDiagram
  actor User
  box Desktop app
    participant Page
    participant Host
  end
  User->>Page: open
  alt allowed
    Page->>Host: read
  else refused
    Page-->>User: message
  end"""
d("close-guard", """
  Page->>Host: turn the close guard on
  Host->>Host: hold the close
  Host-->>Page: close requested
  alt save is running
    Page->>Page: wait for it
  else unsaved changes
    Page->>Disk: save
    opt person picks Discard
      Page->>Host: quit
    end
  end""")

out = ["# Samples", ""]
for name, body in S.items():
    out += [f"## {name}", "", "```mermaid", body, "```", ""]
open("samples.md", "w").write("\n".join(out))
print(len(S))
