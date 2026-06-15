import {
  Component,
  ElementRef,
  Inject,
  OnInit,
  ViewChild,
} from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogRef,
} from "@angular/material/dialog";
import { DomSanitizer } from "@angular/platform-browser";
import { API_ENDPOINTS } from "src/app/config/api.constant";
import { ApiService } from "src/app/services/api.service";
import { LocalStorageService } from "src/app/services/storage.service";

@Component({
  standalone: false,
  selector: "nectar-add-medical",
  templateUrl: "./add-medical.component.html",
  styleUrls: ["./add-medical.component.scss"],
})
export class AddMedicalComponent implements OnInit {
  @ViewChild("upload")
  myInputVariable!: ElementRef;

  patientName: any;
  addMedicalForm!: FormGroup;
  submitted = false;

  // UI state
  isDragOver = false;
  uploading = false;
  saving = false;
  fileName = "";
  fileSize = "";

  img: { url?: any; fileType?: string } = {};

  private readonly MAX_BYTES = 10 * 1024 * 1024; // 10 MB

  constructor(
    private matdialogRef: MatDialogRef<AddMedicalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private sanitizer: DomSanitizer,
    private apiService: ApiService,
    private dialog: MatDialog,
    private localStorage: LocalStorageService,
    private fb: FormBuilder
  ) {}

  ngOnInit(): void {
    const detail = JSON.parse(this.localStorage.getItem("userDetail"));
    this.patientName = detail?.fullName;
    this.addMedicalForm = this.fb.group({
      title: ["", [Validators.required, Validators.minLength(2)]],
      date: ["", [Validators.required]],
      recordType: ["", [Validators.required]],
    });

    if (this.data?.title) {
      this.addMedicalForm.patchValue({ title: this?.data?.title });
      this.addMedicalForm.controls["title"].disable();
    }
  }

  get f() {
    return this.addMedicalForm.controls;
  }

  // ---------- File handling ----------
  selectFile(event: any) {
    const file: File | undefined = event?.target?.files?.[0];
    if (!file) return;
    this.handleFile(file);
    if (event.target) event.target.value = "";
  }

  onDragOver(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    this.isDragOver = true;
  }
  onDragLeave(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    this.isDragOver = false;
  }
  onDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    this.isDragOver = false;
    const file = e.dataTransfer?.files?.[0];
    if (file) this.handleFile(file);
  }

  private handleFile(file: File) {
    const allowed = ["image/png", "image/jpeg", "image/jpg", "application/pdf"];
    if (!allowed.includes(file.type)) return;
    if (file.size > this.MAX_BYTES) return;

    this.uploading = true;
    this.fileName = file.name;
    this.fileSize = this.formatBytes(file.size);

    this.apiService.fileUpload(file).subscribe({
      next: (res: any) => {
        this.uploading = false;
        this.img = {
          url: res.result.uri.uri,
          fileType: res.result.uri.mimeType.includes("image") ? "image" : "pdf",
        };
      },
      error: () => {
        this.uploading = false;
      },
    });
  }

  private formatBytes(bytes: number): string {
    if (!bytes) return "";
    const units = ["B", "KB", "MB"];
    let i = 0;
    let v = bytes;
    while (v >= 1024 && i < units.length - 1) {
      v /= 1024;
      i++;
    }
    return `${v.toFixed(v < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
  }

  removeFile() {
    this.img = {};
    this.fileName = "";
    this.fileSize = "";
  }

  cancel() {
    this.dialog.closeAll();
  }

  done() {
    this.submitted = true;
    if (!this.addMedicalForm.valid || !this.img?.url) return;
    if (this.saving) return;
    this.saving = true;

    if (!this.data?.title && !this.data?.id) {
      const payload = {
        title: this.addMedicalForm.value.title,
        patientName: this.patientName,
        date: this.addMedicalForm.value.date,
        status: 1,
        type: this.addMedicalForm.value.recordType,
        url: {
          url: this.img.url,
          status: 0,
          fileType: this.img.fileType,
        },
      };
      this.apiService
        .post(API_ENDPOINTS.patient.MedicalRecord, payload)
        .subscribe({
          next: () => {
            this.saving = false;
            this.dialog.closeAll();
          },
          error: () => {
            this.saving = false;
          },
        });
    } else {
      const payload = {
        url: {
          url: this.img.url,
          status: 0,
          fileType: this.img.fileType,
        },
      };
      this.apiService
        .put(
          `${API_ENDPOINTS.patient.MedicalRecord}/${this.data?.id}`,
          payload
        )
        .subscribe({
          next: () => {
            this.saving = false;
            this.dialog.closeAll();
          },
          error: () => {
            this.saving = false;
          },
        });
    }
  }
}
