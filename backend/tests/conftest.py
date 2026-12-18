import os, tempfile
os.environ["STRATOS_DB"] = os.path.join(tempfile.mkdtemp(), "test.db")
