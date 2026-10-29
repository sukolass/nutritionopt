import os

files_to_include = [
    "index.html",
    "style.css",
    "foods_a.js",
    "foods_b.js",
    "foods_c.js",
    "foods_d.js",
    "data.js",
    "initial_state.js",
    "app.js",
    "solver_logic.js"
]

output_path = r"C:\Users\boern\Downloads\nutropt_source_code.txt"

def create_txt():
    with open(output_path, "w", encoding="utf-8") as outfile:
        for file_name in files_to_include:
            if os.path.exists(file_name):
                outfile.write(f"{'='*50}\n")
                outfile.write(f"FILE: {file_name}\n")
                outfile.write(f"{'='*50}\n\n")
                with open(file_name, "r", encoding="utf-8") as infile:
                    outfile.write(infile.read())
                outfile.write("\n\n\n")
            else:
                outfile.write(f"!!! FILE NOT FOUND: {file_name} !!!\n\n")
    
    print(f"Successfully created {output_path}")

if __name__ == "__main__":
    create_txt()
